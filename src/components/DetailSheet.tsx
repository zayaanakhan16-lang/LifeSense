import { useEffect, useState } from 'react';
import type { CountryEmergency, Facility, HazardCheck, RankedFacility, RouteOption, RouteResult, SearchOrigin } from '../types';
import { useI18n } from '../i18n';
import { capabilityLabel } from '../data/capabilities';
import { dialHref } from '../lib/emergency';
import { formatDistance, formatEta } from '../lib/geo';
import { buildShareText, shareOrCopy } from '../lib/share';
import { polishMemo } from '../lib/groq';
import { MANEUVER_KEY } from '../lib/nav';
import { trafficDelayMinutes } from '../lib/traffic';
import { FacilityPhoto } from './FacilityPhoto';
import {
  AlertIcon,
  AmbulanceIcon,
  CloseIcon,
  DirectionsIcon,
  ExternalIcon,
  PhoneIcon,
  ShareIcon,
  TurnIcon,
} from './Icons';

interface DetailSheetProps {
  facility: (Facility & Partial<RankedFacility>) | null;
  route?: RouteResult;
  origin: SearchOrigin | null;
  conditionLabel: string;
  units: 'km' | 'mi';
  emergency: CountryEmergency;
  ambulances: Facility[];
  hazard?: HazardCheck;
  routeOptions: RouteOption[];
  activeOptionId?: RouteOption['id'];
  routeReason?: string;
  aiCautions: string[];
  groqKey?: string;
  onSelectRoute: (option: RouteOption) => void;
  onClose: () => void;
  onDirections: (facility: Facility) => void;
  onToast: (message: string) => void;
}

export function DetailSheet(props: DetailSheetProps) {
  const { lang, t } = useI18n();
  const [memo, setMemo] = useState('');
  const facility = props.facility;

  useEffect(() => {
    setMemo(facility?.rankMemo ?? '');
    if (!facility?.rankMemo) return;
    let cancelled = false;
    polishMemo(facility.rankMemo, { language: lang, apiKey: props.groqKey }).then((result) => {
      if (!cancelled) setMemo(result);
    });
    return () => {
      cancelled = true;
    };
  }, [facility?.id, facility?.rankMemo, lang, props.groqKey]);

  if (!facility) return null;

  const evidenceKey = `detail.evidence${facility.evidence === 'OSM_DOCUMENTED' ? 'Osm' : facility.evidence === 'GOOGLE_PHONE_VERIFIED' ? 'Google' : facility.evidence === 'NAME_INFERRED' ? 'Inferred' : 'Unverified'}`;
  const phone = facility.phone;
  const tel = phone ? dialHref(phone) : dialHref(props.emergency.general);
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${facility.location.lat},${facility.location.lng}`;

  const share = async () => {
    if (!props.origin) return;
    const text = buildShareText({
      origin: props.origin,
      conditionLabel: props.conditionLabel,
      best: facility as RankedFacility,
      emergency: props.emergency,
    });
    const result = await shareOrCopy(text);
    props.onToast(result === 'failed' ? t('toast.shareFailed') : t('toast.shareCopied'));
  };

  const rawRows = Object.entries(facility.tags ?? {}).slice(0, 14);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end">
      <button type="button" className="absolute inset-0 cursor-default bg-navy/15 backdrop-blur-[2px]" aria-label={t('detail.close')} onClick={props.onClose} />
      <section
        className="relative z-10 flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl border border-hairline bg-white shadow-float ls-slide-up md:my-3 md:me-3 md:max-h-[calc(100vh-24px)] md:w-[380px] md:rounded-3xl"
        role="dialog"
        aria-modal="true"
        aria-label={t('detail.title')}
      >
        <div className="ls-dark-header relative px-4 pb-4 pt-3.5 text-white">
          <button
            type="button"
            onClick={props.onClose}
            className="absolute end-3 top-3 rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20"
            aria-label={t('detail.close')}
          >
            <CloseIcon size={16} />
          </button>
          <div className="pe-8">
            <div className="mb-1 flex flex-wrap items-center gap-1">
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold tracking-wide">
                {t(`evidence.${facility.evidence}` as never)}
              </span>
              {facility.rank && facility.rank !== 'other' && (
                <span className="rounded-full bg-med px-2 py-0.5 text-[9px] font-bold tracking-wide">
                  {t(`facility.${facility.rank}` as never)}
                </span>
              )}
            </div>
            <h2 className="text-[16px] font-extrabold leading-tight">{facility.name}</h2>
            {facility.address && <p className="mt-1 text-[10px] leading-snug text-white/70">{facility.address}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-white/80">
              {facility.etaMin !== undefined && <span>{formatEta(facility.etaMin)} {t('units.min')}</span>}
              {facility.distanceKm !== undefined && <span>{formatDistance(facility.distanceKm, props.units)}</span>}
              {facility.openNow === true && <span className="text-white">{t('facility.openNow')}</span>}
            </div>
          </div>
        </div>

        <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto p-3.5">
          <FacilityPhoto facility={facility} large className="h-32 w-full rounded-2xl border border-hairline" />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => props.onDirections(facility)}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-med text-[12px] font-bold text-white hover:bg-med-hover"
            >
              <DirectionsIcon size={16} />
              {t('facility.directions')}
            </button>
            <a
              href={tel}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold ${
                phone ? 'border border-med/30 bg-med-tint text-med' : 'border border-hairline bg-cream text-navy'
              }`}
            >
              <PhoneIcon size={15} />
              {phone ? t('facility.call') : t('facility.callEmergency', { number: props.emergency.general })}
            </a>
            <button
              type="button"
              onClick={share}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-white text-navy hover:bg-cream"
              aria-label={t('detail.share')}
            >
              <ShareIcon size={16} />
            </button>
          </div>
          {!phone && <p className="-mt-1 text-[9px] text-muted">{t('facility.noPhone')}</p>}
          {facility.openingHours && (
            <p className="rounded-lg bg-cream/60 px-2 py-1 text-[9px] leading-relaxed text-muted">
              <span className="font-bold text-navy">{t('detail.hours')}</span> {facility.openingHours}
            </p>
          )}

          <div className="rounded-2xl border border-hairline bg-cream/50 p-3">
            <h3 className="text-[11px] font-bold text-navy">{t('detail.evidence')}</h3>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">{t(evidenceKey as never)}</p>
            <p className="mt-1.5 flex items-start gap-1 text-[9px] font-semibold leading-relaxed text-warn">
              <AlertIcon size={11} className="mt-0.5 shrink-0" />
              {t('detail.verifyCall')}
            </p>
          </div>

          <div>
            <h3 className="mb-1.5 text-[11px] font-bold text-navy">{t('facility.capabilities')}</h3>
            <div className="flex flex-wrap gap-1">
              {facility.capabilities.length > 0 ? facility.capabilities.map((capability) => (
                <span key={capability} className="rounded-full border border-med/20 bg-med-tint px-2 py-1 text-[9px] font-semibold text-med">
                  {capabilityLabel(capability, lang)}
                </span>
              )) : <span className="text-[10px] text-muted">{t('evidence.UNVERIFIED')}</span>}
            </div>
          </div>

          {memo && (
            <div>
              <h3 className="mb-1 text-[11px] font-bold text-navy">{t('facility.ranking')}</h3>
              <p className="rounded-xl bg-cream/60 p-2 text-[10px] leading-relaxed text-muted">{memo}</p>
            </div>
          )}
          {facility.aiReason && (
            <div className="rounded-xl border border-med/20 bg-med-tint/60 p-2">
              <h3 className="mb-1 text-[10px] font-bold text-med">{t('ai.assisted')}</h3>
              <p className="text-[9.5px] leading-relaxed text-navy">{facility.aiReason}</p>
              {props.aiCautions.length > 0 && <p className="mt-1 text-[8.5px] leading-relaxed text-warn">{props.aiCautions.join(' · ')}</p>}
            </div>
          )}
          {props.route && (
            <div>
              <h3 className="mb-1 text-[11px] font-bold text-navy">{t('traffic.breakdown')}</h3>
              <p className="rounded-xl bg-cream/60 p-2 text-[9.5px] leading-relaxed text-muted">
                {props.route.provider === 'google' ? t('traffic.live') : t('traffic.modeled')} · {Math.round(props.route.durationMin)} {t('units.min')}
                {props.route.trafficDelayMin !== undefined ? ` · ${t('traffic.delay', { min: Math.round(trafficDelayMinutes(props.route)) })}` : ''}
                {props.route.staticDurationMin !== undefined ? ` · ${t('traffic.freeFlow', { min: Math.round(props.route.staticDurationMin) })}` : ''}
              </p>
            </div>
          )}
          {props.routeOptions.length > 1 && (
            <div>
              <h3 className="mb-1 text-[11px] font-bold text-navy">{t('route.title')}</h3>
              <div className="flex flex-wrap gap-1">
                {props.routeOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => props.onSelectRoute(option)}
                    className={`rounded-full border px-2 py-1 text-[9px] font-bold ${
                      props.activeOptionId === option.id ? 'border-med bg-med text-white' : 'border-hairline bg-white text-navy'
                    }`}
                  >
                    {option.id === 'fastest' ? t('route.fastest') : props.hazard?.status === 'risk' ? t('route.floodAware') : t('route.alternate')} · {Math.max(1, Math.round(option.route.durationMin))} {t('units.min')}
                  </button>
                ))}
              </div>
              {props.routeReason && <p className="mt-1 text-[8.5px] leading-relaxed text-muted">{t('ai.assisted')} · {props.routeReason}</p>}
            </div>
          )}
          {props.hazard && (
            <div className={`rounded-xl border p-2 ${props.hazard.status === 'risk' ? 'border-warn/40 bg-[#FFF7ED]' : 'border-hairline bg-cream/40'}`}>
              <h3 className={`mb-1 text-[10px] font-bold ${props.hazard.status === 'risk' ? 'text-warn' : 'text-navy'}`}>
                {t('hazard.title')} · {props.hazard.status === 'risk' ? t('hazard.risk') : props.hazard.status === 'clear' ? t('hazard.clear') : t('hazard.unavailable')}
              </h3>
              <p className="text-[8.5px] leading-relaxed text-muted">{props.hazard.status === 'risk' ? t('hazard.riskNote') : props.hazard.status === 'clear' ? t('hazard.clearNote') : t('hazard.unavailable')}</p>
            </div>
          )}

          {props.route && props.route.steps.length > 0 && (
            <div>
              <h3 className="mb-1 text-[11px] font-bold text-navy">{t('detail.routeSteps')}</h3>
              <ol className="space-y-1">
                {props.route.steps.slice(0, 18).map((step, index) => (
                  <li key={`${step.cumulativeM}-${index}`} className="flex items-start gap-1.5 text-[9.5px] leading-snug text-muted">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-navy shadow-pill">
                      <TurnIcon maneuver={step.maneuver} size={11} />
                    </span>
                    <span>
                      <span className="font-semibold text-navy">{t(MANEUVER_KEY[step.maneuver])}</span>
                      {step.road ? <span> {t('nav.onRoad', { road: step.road })}</span> : null}
                      <span className="ms-1 text-[8.5px]">{formatDistance(step.distanceM / 1000, props.units)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div>
            <h3 className="mb-1.5 text-[11px] font-bold text-navy">{t('detail.ambulanceTitle')}</h3>
            {props.ambulances.length > 0 ? (
              <div className="space-y-1">
                {props.ambulances.slice(0, 4).map((ambulance) => (
                  <div key={ambulance.id} className="flex items-center gap-2 rounded-xl border border-hairline bg-white p-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-white"><AmbulanceIcon size={14} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-bold text-navy">{ambulance.name}</div>
                      <div className="text-[8.5px] text-muted">
                        {ambulance.distanceKm !== undefined ? formatDistance(ambulance.distanceKm, props.units) : ambulance.address}
                      </div>
                    </div>
                    <a
                      href={dialHref(ambulance.phone ?? props.emergency.ambulance)}
                      className="rounded-full border border-hairline px-2 py-1 text-[9px] font-bold text-navy hover:bg-cream"
                    >
                      {t('detail.ambulanceCall')}
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-cream/60 p-2 text-[9.5px] leading-relaxed text-muted">
                {t('detail.ambulanceNone')} <span className="font-bold text-navy">{props.emergency.ambulance}</span>
              </p>
            )}
          </div>

          {rawRows.length > 0 && (
            <details className="rounded-xl border border-hairline p-2">
              <summary className="cursor-pointer text-[10px] font-bold text-navy">{t('detail.rawTags')}</summary>
              <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-[8.5px] text-muted">
                {rawRows.map(([key, value]) => (
                  <div key={key} className="contents">
                    <dt className="font-semibold text-navy">{key}</dt>
                    <dd className="break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {facility.types.length > 0 && (
            <p className="text-[8.5px] leading-relaxed text-muted">
              <span className="font-bold text-navy">{t('detail.rawTags')}: </span>
              {facility.types.slice(0, 12).join(', ')}
            </p>
          )}

          <div className="flex flex-wrap gap-2 text-[10px]">
            {facility.website && (
              <a href={facility.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-med hover:underline">
                <ExternalIcon size={12} />
                {t('detail.website')}
              </a>
            )}
            <a href={googleMapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-muted hover:text-navy hover:underline">
              <ExternalIcon size={12} />
              {t('detail.openInGoogleMaps')}
            </a>
          </div>
          <p className="border-t border-hairline pt-2 text-[8.5px] leading-relaxed text-muted">{t('footer.disclaimer')}</p>
        </div>
      </section>
    </div>
  );
}
