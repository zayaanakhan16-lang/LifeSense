import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppMode, Facility, LatLng, RankedFacility, RouteProvider, RouteResult, SearchOrigin, AppSettings, ConditionId, DataProvider, HazardCheck, RouteOption } from './types';
import { I18nContext, MESSAGES, detectLang, dirFor, interpolate, type Lang, type MessageKey, type Translate } from './i18n';
import { TopBar, type PageId } from './components/TopBar';
import { MapCanvas, type MapCanvasHandle } from './components/MapCanvas';
import { SearchStack } from './components/SearchStack';
import { MapControls } from './components/MapControls';
import { BottomCta } from './components/BottomCta';
import { ResultsPanel } from './components/ResultsPanel';
import { DetailSheet } from './components/DetailSheet';
import { NavigationOverlay } from './components/NavigationOverlay';
import { DataStatusPill } from './components/DataStatusPill';
import { Toast } from './components/Toast';
import { AgencyDashboard } from './components/AgencyDashboard';
import { SosReportSheet } from './components/SosReportSheet';
import { HowItWorks } from './components/pages/HowItWorks';
import { Accuracy } from './components/pages/Accuracy';
import { SettingsPage } from './components/pages/Settings';
import { findFacilities } from './lib/providers/orchestrator';
import { searchNominatim, reverseNominatim } from './lib/providers/osm';
import { fetchGoogleDetails } from './lib/providers/google';
import { routeCandidates, getRoute, getRouteAlternatives } from './lib/routing';
import { rankFacilities } from './lib/ranking';
import { progressOnRoute } from './lib/nav';
import { pointAtFraction } from './lib/geo';
import { sessionCostGuard } from './lib/costGuard';
import { GROQ_API_KEY, hasGoogleKey } from './lib/config';
import { lookupEmergency, dialHref, countryFromTimezone } from './lib/emergency';
import { checkRouteHazard } from './lib/hazard';
import { routeOptionsFromRoutes, trafficDelayMinutes } from './lib/traffic';
import { computeCoverage } from './lib/coverage';
import { capabilityLabel } from './data/capabilities';
import { applyHospitalReasoning, getAiError, reasonHospitals, reasonRoute } from './lib/ai';
import { addSosReport, buildSosSummary, decodeSos, loadSosQueue, saveSosQueue, updateSosStatus, type SosReport, type SosStatus } from './lib/sos';
import { shareOrCopy } from './lib/share';

const SETTINGS_KEY = 'lifesense.settings';
const DEFAULT_SETTINGS: AppSettings = { lang: 'en', units: 'km', radiusKm: 10 };

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, lang: detectLang() };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      lang: typeof parsed.lang === 'string' ? parsed.lang : detectLang(),
      units: parsed.units === 'mi' ? 'mi' : 'km',
      radiusKm: [5, 10, 20, 50].includes(Number(parsed.radiusKm)) ? Number(parsed.radiusKm) : 10,
      groqKey: typeof parsed.groqKey === 'string' ? parsed.groqKey : undefined,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, lang: detectLang() };
  }
}

interface NavState {
  active: boolean;
  started: boolean;
  simulation: boolean;
  gpsDenied: boolean;
  progress: ReturnType<typeof progressOnRoute> | null;
  position?: LatLng;
}

const INITIAL_NAV: NavState = {
  active: false,
  started: false,
  simulation: false,
  gpsDenied: false,
  progress: null,
};

export default function App() {
  const initialSettings = useMemo(loadSettings, []);
  const [lang, setLang] = useState<Lang>(() => {
    const normalized = initialSettings.lang.toLowerCase().split('-')[0];
    return (['en', 'es', 'ur', 'hi', 'ar', 'fr', 'pt', 'id'].includes(normalized) ? normalized : 'en') as Lang;
  });
  const [settings, setSettings] = useState<AppSettings>({ ...initialSettings, lang });
  const groqKey = settings.groqKey || GROQ_API_KEY;
  const dir = dirFor(lang);
  const t = useCallback<Translate>((key, vars) => interpolate(MESSAGES[lang][key] ?? MESSAGES.en[key] ?? key, vars), [lang]);

  const [condition, setCondition] = useState<ConditionId>('general');
  const conditionRef = useRef<ConditionId>('general');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Awaited<ReturnType<typeof searchNominatim>>>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [origin, setOrigin] = useState<SearchOrigin | null>(null);
  const [mapCenter, setMapCenter] = useState<LatLng>({ lat: 20, lng: 18 });
  const [country, setCountry] = useState(() => {
    const initial = countryFromTimezone();
    return initial;
  });
  const [provider, setProvider] = useState<DataProvider>(() => (hasGoogleKey() ? 'google' : 'osm'));
  const [routeProvider, setRouteProvider] = useState<RouteProvider>(() => (hasGoogleKey() ? 'google' : 'osrm'));
  const [warnings, setWarnings] = useState<string[]>([]);
  const [weatherPenalty, setWeatherPenalty] = useState(1);
  const [ranked, setRanked] = useState<RankedFacility[]>([]);
  const [ambulances, setAmbulances] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [activeRoute, setActiveRoute] = useState<RouteResult | undefined>();
  const [detailFacility, setDetailFacility] = useState<(Facility & Partial<RankedFacility>) | null>(null);
  const [nav, setNav] = useState<NavState>(INITIAL_NAV);
  const [page, setPage] = useState<PageId | null>(null);
  const [mapStyle, setMapStyle] = useState<'light' | 'satellite'>('light');
  const [pitch, setPitch] = useState(22);
  const [toast, setToast] = useState<string | null>(null);
  const [symptom, setSymptom] = useState('');
  const [hazard, setHazard] = useState<HazardCheck | undefined>();
  const [showHazard, setShowHazard] = useState(true);
  const [routeOptions, setRouteOptions] = useState<RouteOption[]>([]);
  const [routeReason, setRouteReason] = useState<string | undefined>();
  const [activeOptionId, setActiveOptionId] = useState<RouteOption['id']>('fastest');
  const [aiCautions, setAiCautions] = useState<string[]>([]);
  const [mode, setMode] = useState<AppMode>('sos');
  const [sosQueue, setSosQueue] = useState<SosReport[]>(() => loadSosQueue());
  const [sosOpen, setSosOpen] = useState(false);
  const [selectedSosId, setSelectedSosId] = useState<string | undefined>(() => loadSosQueue()[0]?.id);
  const aiKeyRef = useRef('');
  const routeReasonKeyRef = useRef('');
  const pendingDispatchRef = useRef<string | null>(null);
  const aiNoticeRef = useRef<string | null>(null);

  const mapRef = useRef<MapCanvasHandle | null>(null);
  const facilitiesRef = useRef<Facility[]>([]);
  const etasRef = useRef<Record<string, number>>({});
  const routeByRef = useRef<Record<string, RouteResult>>({});
  const searchSeq = useRef(0);
  const suggestionSeq = useRef(0);
  const toastTimer = useRef<number | undefined>();
  const lastCameraFollow = useRef(0);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    conditionRef.current = condition;
  }, [condition]);

  useEffect(() => {
    saveSosQueue(sosQueue);
  }, [sosQueue]);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('sos');
    if (!code) return;
    const report = decodeSos(code);
    if (report) {
      setSosQueue((current) => addSosReport(current, { ...report, source: 'imported' }));
      setSelectedSosId(report.id);
      setMode('agency');
      showToast(t('agency.imported'));
    }
    // Run once on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, lang }));
      localStorage.setItem('lifesense.lang', lang);
    } catch {
      // Local storage can be unavailable in private mode.
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [settings, lang, dir]);

  const rerank = useCallback((nextCondition: ConditionId) => {
    if (!origin || facilitiesRef.current.length === 0) return;
    const result = rankFacilities(facilitiesRef.current, {
      condition: nextCondition,
      origin,
      etaByFacility: etasRef.current,
      weatherPenalty,
    }).map((facility) => ({ ...facility, route: routeByRef.current[facility.id] }));
    setRanked(result);
    const best = result.find((facility) => facility.rank === 'best');
    if (best) {
      setSelectedId(best.id);
      setActiveRoute(best.route);
    }
    setDetailFacility(null);
    setResultsOpen(result.length > 0);
    aiKeyRef.current = '';
    routeReasonKeyRef.current = '';
    setRouteOptions([]);
    setRouteReason(undefined);
  }, [origin, weatherPenalty]);

  useEffect(() => {
    conditionRef.current = condition;
    rerank(condition);
  }, [condition, rerank]);

  useEffect(() => {
    if (!groqKey || ranked.length === 0) return;
    const ids = ranked.map((facility) => facility.id).sort().join('|');
    const key = `${condition}:${lang}:${ids}`;
    if (aiKeyRef.current === key) return;
    aiKeyRef.current = key;
    let cancelled = false;
    reasonHospitals(ranked, condition, hazard, lang, groqKey).then((reasoning) => {
      if (cancelled || !reasoning || aiKeyRef.current !== key) return;
      const applied = applyHospitalReasoning(ranked, reasoning);
      setRanked(applied);
      setAiCautions(reasoning.cautions);
      const bestFacility = applied.find((facility) => facility.rank === 'best');
      if (bestFacility) {
        setSelectedId(bestFacility.id);
        setActiveRoute(bestFacility.route ?? activeRoute);
      }
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ranked, condition, hazard, lang, groqKey, activeRoute]);

  useEffect(() => {
    if (!activeRoute) {
      setHazard(undefined);
      return;
    }
    let cancelled = false;
    checkRouteHazard(activeRoute).then((result) => {
      if (!cancelled) setHazard(result);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeRoute]);

  useEffect(() => {
    if (!groqKey || routeOptions.length < 2) {
      if (routeOptions.length < 2) setRouteReason(undefined);
      return;
    }
    const key = `${routeOptions.map((option) => `${option.id}:${Math.round(option.route.durationMin)}`).join('|')}:${hazard?.status ?? 'na'}`;
    if (routeReasonKeyRef.current === key) return;
    routeReasonKeyRef.current = key;
    let cancelled = false;
    reasonRoute(routeOptions, hazard, lang, groqKey).then((reasoning) => {
      if (cancelled || !reasoning) {
        if (!cancelled && getAiError() && aiNoticeRef.current !== getAiError()) {
          aiNoticeRef.current = getAiError();
          showToast(t('ai.error'));
        }
        return;
      }
      setRouteReason(`${reasoning.reason}${reasoning.recommended !== routeOptions[0]?.id ? ` · ${reasoning.recommended}` : ''}`);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [routeOptions, hazard, lang, groqKey]);

  const runSearch = useCallback(async (searchOrigin: SearchOrigin) => {
    const seq = ++searchSeq.current;
    setLoading(true);
    setErrorKey(null);
    setDetailFacility(null);
    setResultsOpen(true);
    try {
      const result = await findFacilities(searchOrigin, settings.radiusKm);
      if (seq !== searchSeq.current) return;
      setProvider(result.provider);
      setWarnings(result.warnings);
      setAmbulances(result.ambulances);
      setWeatherPenalty(result.weatherPenalty);
      facilitiesRef.current = result.facilities;
      const batch = await routeCandidates(searchOrigin, result.facilities, result.weatherPenalty, 8);
      if (seq !== searchSeq.current) return;
      etasRef.current = batch.etaByFacility;
      routeByRef.current = batch.routeByFacility;
      setRouteProvider(batch.provider);
      const nextRanked = rankFacilities(result.facilities, {
        condition: conditionRef.current,
        origin: searchOrigin,
        etaByFacility: batch.etaByFacility,
        weatherPenalty: result.weatherPenalty,
      }).map((facility) => ({ ...facility, route: batch.routeByFacility[facility.id] }));
      setRanked(nextRanked);
      aiKeyRef.current = '';
      routeReasonKeyRef.current = '';
      setRouteOptions([]);
      setRouteReason(undefined);
      setHazard(undefined);
      setAiCautions([]);
      const best = nextRanked.find((facility) => facility.rank === 'best');
      if (best) {
        setSelectedId(best.id);
        setActiveRoute(best.route);
      } else {
        setSelectedId(undefined);
        setActiveRoute(undefined);
        setErrorKey('error.noFacilities');
      }
      setResultsOpen(nextRanked.length > 0);
      if (nextRanked.length > 0) window.setTimeout(() => mapRef.current?.fitFacilities(), 260);
    } catch (error) {
      if (seq !== searchSeq.current) return;
      facilitiesRef.current = [];
      setRanked([]);
      setAmbulances([]);
      setErrorKey(error instanceof Error && error.message === 'COST_GUARD_NEARBY' ? 'toast.rateLimited' : 'error.provider');
    } finally {
      if (seq === searchSeq.current) setLoading(false);
    }
  }, [settings.radiusKm]);

  useEffect(() => {
    if (!origin) return;
    void runSearch(origin);
  }, [origin, runSearch]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    const seq = ++suggestionSeq.current;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      if (!sessionCostGuard.spend('geocode')) {
        setSearching(false);
        return;
      }
      try {
        const found = await searchNominatim(q, lang);
        if (seq === suggestionSeq.current) setSuggestions(found);
      } catch {
        if (seq === suggestionSeq.current) setSuggestions([]);
      } finally {
        if (seq === suggestionSeq.current) setSearching(false);
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [query, lang]);

  useEffect(() => {
    if (!origin) return;
    if (origin.countryCode) {
      const entry = lookupEmergency(origin.countryCode).entry;
      setCountry({ code: origin.countryCode, name: origin.countryName ?? entry.name });
      return;
    }
    let cancelled = false;
    if (!sessionCostGuard.spend('reverse')) return;
    reverseNominatim(origin, lang).then((result) => {
      if (cancelled || !result.code) return;
      setCountry({ code: result.code, name: result.name ?? lookupEmergency(result.code).entry.name });
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [origin, lang]);

  useEffect(() => {
    if (origin) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!sessionCostGuard.spend('reverse')) return;
      try {
        const result = await reverseNominatim(mapCenter, lang);
        if (!cancelled && result.code) {
          setCountry({ code: result.code, name: result.name ?? lookupEmergency(result.code).entry.name });
        }
      } catch {
        // Timezone fallback stays visible.
      }
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mapCenter, origin, lang]);

  const handleLocate = useCallback(() => {
    if (!navigator.geolocation) {
      showToast(t('toast.locationDenied'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const next: SearchOrigin = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          label: t('search.myLocation'),
        };
        setOrigin(next);
        mapRef.current?.flyTo(next, 13, 30);
        showToast(t('toast.locationFound'));
      },
      () => {
        setLocating(false);
        showToast(t('toast.locationDenied'));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  }, [showToast, t]);

  const handleSelectPlace = useCallback((place: Awaited<ReturnType<typeof searchNominatim>>[number]) => {
    setOrigin({
      ...place.location,
      label: place.label,
      countryCode: place.countryCode,
      countryName: place.countryName,
    });
    setQuery(place.name);
    setSuggestions([]);
    mapRef.current?.flyTo(place.location, 12, 25);
  }, []);

  const handleFind = useCallback(() => {
    if (origin) {
      void runSearch(origin);
      return;
    }
    const next: SearchOrigin = { ...mapCenter, label: t('search.useMapCenter') };
    setOrigin(next);
  }, [origin, runSearch, mapCenter, t]);

  const handleDirections = useCallback(async (facility: Facility) => {
    if (!origin) return;
    setSelectedId(facility.id);
    setDetailFacility(null);
    setResultsOpen(false);
    let route = routeByRef.current[facility.id] ?? (facility as RankedFacility).route;
    let options: RouteOption[] = route ? routeOptionsFromRoutes([route]) : [];
    try {
      const result = await getRouteAlternatives(origin, facility.location, weatherPenalty);
      if (result.routes.length > 0) {
        options = routeOptionsFromRoutes(result.routes);
        route = options[0].route;
        routeByRef.current[facility.id] = route;
      }
    } catch {
      if (!route) {
        try {
          route = (await getRoute(origin, facility.location, weatherPenalty)).route;
          routeByRef.current[facility.id] = route;
          options = routeOptionsFromRoutes([route]);
        } catch {
          return;
        }
      }
    }
    if (!route) return;
    setActiveOptionId('fastest');
    setRouteOptions(options);
    setActiveRoute(route);
    setNav({ active: true, started: false, simulation: false, gpsDenied: false, progress: null, position: origin });
    window.setTimeout(() => mapRef.current?.fitRoute(), 120);
  }, [origin, weatherPenalty]);

  const handleSelectRoute = useCallback((option: RouteOption) => {
    setActiveOptionId(option.id);
    setActiveRoute(option.route);
    if (selectedId) routeByRef.current[selectedId] = option.route;
    const start = nav.position ?? origin ?? option.route.geometry[0];
    setNav((current) => ({
      ...current,
      position: start,
      progress: progressOnRoute(start, option.route),
    }));
    window.setTimeout(() => mapRef.current?.fitRoute(), 80);
  }, [nav.position, origin, selectedId]);

  const handleExitNavigation = useCallback(() => {
    setNav(INITIAL_NAV);
    setResultsOpen(true);
  }, []);

  const handleStartNavigation = useCallback(() => {
    if (!activeRoute) return;
    const startPoint = nav.position ?? origin ?? activeRoute.geometry[0];
    if (!navigator.geolocation) {
      setNav((current) => ({
        ...current,
        active: true,
        started: true,
        simulation: true,
        gpsDenied: true,
        position: startPoint,
        progress: progressOnRoute(startPoint, activeRoute),
      }));
      return;
    }
    setNav((current) => ({
      ...current,
      active: true,
      started: true,
      simulation: false,
      gpsDenied: false,
      position: startPoint,
      progress: progressOnRoute(startPoint, activeRoute),
    }));
    mapRef.current?.setPitch(48);
  }, [activeRoute, nav.position, origin]);

  const handleSimulate = useCallback(() => {
    if (!activeRoute || activeRoute.geometry.length < 2) return;
    const startPoint = activeRoute.geometry[0];
    setNav((current) => ({
      ...current,
      active: true,
      started: true,
      simulation: true,
      gpsDenied: false,
      position: startPoint,
      progress: progressOnRoute(startPoint, activeRoute),
    }));
    showToast(t('toast.gpsSimulation'));
    mapRef.current?.fitRoute();
  }, [activeRoute, showToast, t]);

  useEffect(() => {
    if (!nav.active || !nav.started || nav.simulation || !activeRoute) return;
    if (!navigator.geolocation) {
      setNav((current) => ({ ...current, gpsDenied: true }));
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        setNav((current) => ({
          ...current,
          position: point,
          progress: progressOnRoute(point, activeRoute),
        }));
        const now = Date.now();
        if (now - lastCameraFollow.current > 5000) {
          lastCameraFollow.current = now;
          mapRef.current?.flyTo(point, 16, 50);
        }
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setNav((current) => ({ ...current, gpsDenied: true }));
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [nav.active, nav.started, nav.simulation, activeRoute]);

  useEffect(() => {
    if (!nav.active || !nav.simulation || !activeRoute || activeRoute.geometry.length < 2) return;
    const duration = Math.min(60000, Math.max(15000, activeRoute.durationMin * 700));
    const startedAt = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const fraction = Math.min(1, (now - startedAt) / duration);
      const point = pointAtFraction(activeRoute.geometry, fraction);
      setNav((current) => ({
        ...current,
        position: point,
        progress: progressOnRoute(point, activeRoute),
      }));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [nav.active, nav.simulation, activeRoute]);

  useEffect(() => {
    if (!detailFacility || detailFacility.source !== 'google' || detailFacility.phone) return;
    let cancelled = false;
    if (!sessionCostGuard.spend('details')) return;
    fetchGoogleDetails(detailFacility.id).then((patch) => {
      if (!patch || cancelled) return;
      setDetailFacility((current) => (current && current.id === detailFacility.id ? { ...current, ...patch } : current));
      setRanked((current) => current.map((item) => (item.id === detailFacility.id ? { ...item, ...patch } : item)));
      facilitiesRef.current = facilitiesRef.current.map((item) => (item.id === detailFacility.id ? { ...item, ...patch } : item));
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [detailFacility]);

  const handleOpenDetail = useCallback((facility: Facility & Partial<RankedFacility>) => {
    setDetailFacility(facility);
    setSelectedId(facility.id);
    const route = routeByRef.current[facility.id] ?? facility.route;
    if (route) setActiveRoute(route);
    setResultsOpen(false);
  }, []);

  const handleSelectRanked = useCallback((facility: RankedFacility) => {
    setSelectedId(facility.id);
    if (facility.route) setActiveRoute(facility.route);
  }, []);

  const handleLanguage = useCallback((next: Lang) => {
    setLang(next);
    setSettings((current) => ({ ...current, lang: next }));
  }, []);

  const handleSettingsChange = useCallback((next: AppSettings) => {
    setSettings(next);
    const normalized = next.lang.toLowerCase().split('-')[0];
    if (['en', 'es', 'ur', 'hi', 'ar', 'fr', 'pt', 'id'].includes(normalized)) {
      setLang(normalized as Lang);
    }
  }, []);

  const handleReset = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS, lang: 'en' });
    setLang('en');
    sessionCostGuard.reset();
  }, []);

  const handleSosSubmit = useCallback((report: SosReport) => {
    setSosQueue((current) => addSosReport(current, report));
    setSelectedSosId(report.id);
  }, []);

  const handleSosStatus = useCallback((id: string, status: SosStatus) => {
    setSosQueue((current) => updateSosStatus(current, id, status));
    showToast(t('agency.statusUpdated'));
  }, [showToast, t]);

  const handleSosShare = useCallback((report: SosReport) => {
    void shareOrCopy(buildSosSummary(report)).then((result) => {
      showToast(result === 'failed' ? t('toast.shareFailed') : t('toast.shareCopied'));
    });
  }, [showToast, t]);

  const handleNavigateSos = useCallback((report: SosReport) => {
    pendingDispatchRef.current = report.id;
    setSelectedSosId(report.id);
    setMode('sos');
    setSosOpen(false);
    setCondition(report.condition);
    setOrigin({ ...report.location, label: report.address });
    setSelectedId(report.bestHospitalId);
    setPage(null);
    showToast(t('agency.dispatching'));
  }, [t]);

  useEffect(() => {
    if (!pendingDispatchRef.current || ranked.length === 0) return;
    const report = sosQueue.find((item) => item.id === pendingDispatchRef.current);
    if (!report) return;
    const target = (report.bestHospitalId ? ranked.find((facility) => facility.id === report.bestHospitalId) : undefined)
      ?? ranked.find((facility) => facility.rank === 'best');
    if (!target) return;
    pendingDispatchRef.current = null;
    void handleDirections(target);
  }, [ranked, sosQueue, handleDirections]);

  const emergencyInfo = useMemo(() => lookupEmergency(country.code), [country.code]);
  const emergency = emergencyInfo.entry;
  const emergencyCode = emergencyInfo.fallback ? 'INT' : country.code;
  const best = ranked.find((facility) => facility.rank === 'best');
  const navFacility = ranked.find((facility) => facility.id === selectedId) ?? detailFacility ?? best;
  const navCapabilities = navFacility ? navFacility.capabilities.map((capability) => capabilityLabel(capability, lang)) : [];
  const bestRoute = best?.route ?? activeRoute;
  const coverage = useMemo(() => computeCoverage(ranked, origin ?? mapCenter, settings.radiusKm, 2), [ranked, origin, mapCenter, settings.radiusKm]);
  const modeled = routeProvider !== 'google';
  const warningLabels = warnings.map((warning) => {
    if (warning === 'google-fallback') return t('error.googleKey');
    if (warning === 'osm-unavailable') return t('error.provider');
    if (warning === 'ambulance-unavailable') return t('detail.ambulanceNone');
    return warning;
  });

  return (
    <I18nContext.Provider value={{ lang, dir, t }}>
      <div dir={dir} className="relative h-full w-full overflow-hidden bg-cream">
        <MapCanvas
          ref={mapRef}
          facilities={ranked}
          ambulances={ambulances}
          origin={origin}
          selectedId={selectedId}
          route={activeRoute}
          navPosition={nav.position}
          navActive={nav.active}
          mapStyle={mapStyle}
          hazard={hazard}
          showHazard={showHazard}
          coverageGaps={coverage.gaps.map((cell) => cell.center)}
          showCoverageGaps={mode === 'agency'}
          onMoveEnd={(center) => setMapCenter(center)}
          onFacilityClick={(facility) => handleOpenDetail((ranked.find((item) => item.id === facility.id) ?? facility) as RankedFacility)}
          onAmbulanceClick={(facility) => handleOpenDetail(facility)}
        />

        <TopBar
          lang={lang}
          onLang={handleLanguage}
          countryCode={emergencyCode}
          emergencyNumber={emergency.general}
          mode={mode}
          onMode={(next) => {
            setMode(next);
            if (next === 'agency' && sosQueue[0]) setSelectedSosId(sosQueue[0].id);
          }}
          onPage={(next) => {
            setPage(next);
            setDetailFacility(null);
            setSosOpen(false);
          }}
        />

        {!nav.active && !page && (
          <>
            <SearchStack
              query={query}
              onQuery={setQuery}
              suggestions={suggestions}
              searching={searching}
              onSelect={handleSelectPlace}
              onMyLocation={handleLocate}
              locating={locating}
              condition={condition}
              onCondition={setCondition}
              symptom={symptom}
              onSymptom={setSymptom}
              groqKey={groqKey}
              provider={provider}
              modeled={modeled}
              onPage={setPage}
              lang={lang}
              onReportSos={mode === 'sos' ? () => setSosOpen(true) : undefined}
            />
            <MapControls
              pitch={pitch}
              mapStyle={mapStyle}
              onZoomIn={() => mapRef.current?.zoomIn()}
              onZoomOut={() => mapRef.current?.zoomOut()}
              onLocate={handleLocate}
              onTogglePitch={() => {
                const next = pitch > 10 ? 0 : 45;
                setPitch(next);
                mapRef.current?.setPitch(next);
              }}
              onToggleStyle={() => setMapStyle((current) => (current === 'light' ? 'satellite' : 'light'))}
              showHazard={showHazard}
              onToggleHazard={() => setShowHazard((value) => !value)}
            />
            {mode === 'sos' && !sosOpen && (ranked.length > 0 || loading || Boolean(errorKey)) && <ResultsPanel
              open={resultsOpen}
              ranked={ranked}
              condition={condition}
              selectedId={selectedId}
              loading={loading}
              error={errorKey ? t(errorKey) : undefined}
              units={settings.units}
              emergency={emergency}
              origin={origin}
              route={activeRoute}
              aiCautions={aiCautions}
              onToggle={() => setResultsOpen((value) => !value)}
              onSelect={handleSelectRanked}
              onDirections={(facility) => { void handleDirections(facility); }}
              onDetails={handleOpenDetail}
              onRetry={() => { if (origin) void runSearch(origin); }}
              getSnapshot={() => mapRef.current?.getSnapshot() ?? null}
              onToast={showToast}
            />}
            {mode === 'agency' && (
              <AgencyDashboard
                center={origin ?? mapCenter}
                radiusKm={settings.radiusKm}
                facilities={ranked}
                ambulances={ambulances}
                hazard={hazard}
                queue={sosQueue}
                selectedSosId={selectedSosId}
                onSelectSos={setSelectedSosId}
                onStatus={handleSosStatus}
                onNavigateSos={handleNavigateSos}
                onImportSos={(report) => {
                  setSosQueue((current) => addSosReport(current, { ...report, source: 'imported' }));
                  setSelectedSosId(report.id);
                }}
                onShare={handleSosShare}
                onMonitor={() => {
                  mapRef.current?.fitFacilities();
                  showToast(t('agency.monitorDone'));
                }}
                onAccuracy={() => setPage('accuracy')}
                onToast={showToast}
              />
            )}
            <BottomCta
              bestName={best?.name}
              loading={loading}
              hasResults={ranked.length > 0}
              emergencyNumber={emergency.general}
              onFind={handleFind}
              onNavigate={() => { if (best) void handleDirections(best); }}
              onEmergency={() => { window.location.href = dialHref(emergency.general); }}
              hidden={false}
              trafficDelayMin={bestRoute ? trafficDelayMinutes(bestRoute) : undefined}
              trafficModeled={bestRoute?.modeled}
              hazard={hazard}
            />
            <DataStatusPill
              provider={provider}
              routeProvider={routeProvider}
              modeled={modeled}
              warnings={warningLabels}
              hazard={hazard}
              onAccuracy={() => setPage('accuracy')}
            />
          </>
        )}

        {nav.active && activeRoute && (
          <NavigationOverlay
            route={activeRoute}
            progress={nav.progress}
            started={nav.started}
            simulation={nav.simulation}
            gpsDenied={nav.gpsDenied}
            units={settings.units}
            destinationName={navFacility?.name ?? best?.name ?? ''}
            destinationCapabilities={navCapabilities}
            hazard={hazard}
            routeOptions={routeOptions}
            activeOptionId={activeOptionId}
            routeReason={routeReason}
            onSelectRoute={handleSelectRoute}
            onStart={handleStartNavigation}
            onExit={handleExitNavigation}
            onSimulate={handleSimulate}
          />
        )}

        {sosOpen && (
          <SosReportSheet
            open={sosOpen}
            origin={origin}
            condition={condition}
            symptoms={symptom}
            best={best}
            emergency={emergency}
            routeProvider={routeProvider}
            route={bestRoute}
            getSnapshot={() => mapRef.current?.getSnapshot() ?? null}
            onClose={() => setSosOpen(false)}
            onSubmit={handleSosSubmit}
            onToast={showToast}
            onOpenAgency={() => {
              setSosOpen(false);
              setMode('agency');
              setSelectedSosId(sosQueue[0]?.id);
            }}
          />
        )}

        {detailFacility && (
          <DetailSheet
            facility={detailFacility}
            route={detailFacility.id === selectedId ? activeRoute : undefined}
            origin={origin}
            conditionLabel={t(`condition.${condition}` as never)}
            units={settings.units}
            emergency={emergency}
            ambulances={ambulances}
            hazard={hazard}
            routeOptions={routeOptions}
            activeOptionId={activeOptionId}
            routeReason={routeReason}
            aiCautions={aiCautions}
            groqKey={groqKey}
            onSelectRoute={handleSelectRoute}
            onClose={() => setDetailFacility(null)}
            onDirections={(facility) => { void handleDirections(facility); }}
            onToast={showToast}
          />
        )}

        {page === 'how' && <HowItWorks onBack={() => setPage(null)} onOpenMap={() => setPage(null)} />}
        {page === 'accuracy' && <Accuracy onBack={() => setPage(null)} />}
        {page === 'settings' && (
          <SettingsPage
            lang={lang}
            settings={settings}
            onBack={() => setPage(null)}
            onLang={handleLanguage}
            onChange={handleSettingsChange}
            onReset={handleReset}
            onToast={showToast}
          />
        )}

        <Toast message={toast} />
      </div>
    </I18nContext.Provider>
  );
}
