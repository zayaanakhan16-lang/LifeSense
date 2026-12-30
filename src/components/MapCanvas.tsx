import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import maplibregl, { type LngLatBoundsLike, type Map as MapLibreMap, type Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Facility, HazardCheck, LatLng, RankedFacility, RouteResult, SearchOrigin } from '../types';
import { bboxOf } from '../lib/geo';
import { hazardCorridorFeatures, trafficFeatureCollection } from '../lib/traffic';

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';
const SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: 'Esri, Maxar, Earthstar Geographics',
      maxzoom: 19,
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#dfe7ef' } },
    { id: 'esri', type: 'raster', source: 'esri', paint: { 'raster-saturation': -0.12, 'raster-brightness-max': 0.92 } },
  ],
};

export interface MapCanvasHandle {
  flyTo: (location: LatLng, zoom?: number, pitch?: number) => void;
  fitRoute: () => void;
  fitFacilities: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setPitch: (pitch: number) => void;
  getCenter: () => LatLng | null;
  getSnapshot: () => string | null;
}

interface MapCanvasProps {
  facilities: RankedFacility[];
  ambulances: Facility[];
  origin: SearchOrigin | null;
  selectedId?: string;
  route?: RouteResult;
  navPosition?: LatLng;
  navActive: boolean;
  mapStyle: 'light' | 'satellite';
  hazard?: HazardCheck;
  showHazard: boolean;
  coverageGaps?: LatLng[];
  showCoverageGaps?: boolean;
  onMoveEnd: (center: LatLng, zoom: number) => void;
  onFacilityClick: (facility: Facility) => void;
  onAmbulanceClick?: (facility: Facility) => void;
}

const CROSS_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z" fill="#fff"/></svg>';
const DARK_CROSS_SVG = '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z" fill="#0B2C59"/></svg>';
const AMBULANCE_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16V7h10v9"/><path d="M13 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M7 9.5h3M8.5 8v3"/></svg>';

function createFacilityElement(facility: Facility, ranked: RankedFacility | undefined, selected: boolean): HTMLDivElement {
  const wrapper = document.createElement('div');
  const kind = ranked?.rank ?? 'other';
  wrapper.className = `ls-marker ls-marker-${kind}${selected ? ' ls-marker-selected' : ''}`;
  wrapper.setAttribute('role', 'button');
  wrapper.setAttribute('tabindex', '0');
  wrapper.setAttribute('aria-label', facility.name);
  const pulse = document.createElement('span');
  pulse.className = 'ls-pulse';
  const pin = document.createElement('div');
  pin.className = 'ls-marker-pin';
  const isCross = kind !== 'nearest';
  pin.innerHTML = isCross ? CROSS_SVG : DARK_CROSS_SVG;
  wrapper.appendChild(pulse);
  wrapper.appendChild(pin);
  return wrapper;
}

function createDestinationElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'ls-marker ls-marker-best';
  wrapper.setAttribute('aria-hidden', 'true');
  const pulse = document.createElement('span');
  pulse.className = 'ls-pulse';
  const pin = document.createElement('div');
  pin.className = 'ls-marker-pin';
  pin.innerHTML = CROSS_SVG;
  wrapper.appendChild(pulse);
  wrapper.appendChild(pin);
  return wrapper;
}

function createAmbulanceElement(facility: Facility): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'ls-marker ls-marker-ambulance';
  wrapper.setAttribute('role', 'button');
  wrapper.setAttribute('tabindex', '0');
  wrapper.setAttribute('aria-label', facility.name);
  const pin = document.createElement('div');
  pin.className = 'ls-marker-pin';
  pin.innerHTML = AMBULANCE_SVG;
  wrapper.appendChild(pin);
  return wrapper;
}

function createOriginElement(): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.style.position = 'relative';
  wrapper.style.width = '18px';
  wrapper.style.height = '18px';
  const pulse = document.createElement('span');
  pulse.className = 'ls-user-pulse';
  const dot = document.createElement('span');
  dot.className = 'ls-user-dot';
  wrapper.appendChild(pulse);
  wrapper.appendChild(dot);
  return wrapper;
}

export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(function MapCanvas(props, ref) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const originMarkerRef = useRef<Marker | null>(null);
  const destinationMarkerRef = useRef<Marker | null>(null);
  const navMarkerRef = useRef<Marker | null>(null);
  const styleRef = useRef<'light' | 'satellite'>('light');
  const routeRef = useRef<RouteResult | undefined>(props.route);
  const hazardRef = useRef<HazardCheck | undefined>(props.hazard);
  const showHazardRef = useRef(props.showHazard);
  const facilityClickRef = useRef(props.onFacilityClick);
  const ambulanceClickRef = useRef(props.onAmbulanceClick);
  facilityClickRef.current = props.onFacilityClick;
  ambulanceClickRef.current = props.onAmbulanceClick;
  const fittedRouteRef = useRef<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: LIGHT_STYLE,
      center: [18, 20],
      zoom: 1.55,
      pitch: 22,
      bearing: 0,
      maxPitch: 68,
      minZoom: 1,
      preserveDrawingBuffer: true,
      attributionControl: false,
      dragRotate: true,
      touchPitch: true,
    });
    mapRef.current = map;
    if (import.meta.env.DEV) {
      (window as unknown as { __lsMap?: MapLibreMap }).__lsMap = map;
    }
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    map.on('load', () => {
      tintLightStyle(map);
      ensureRouteLayers(map, routeRef.current, hazardRef.current, showHazardRef.current);
      props.onMoveEnd({ lat: map.getCenter().lat, lng: map.getCenter().lng }, map.getZoom());
    });
    map.on('moveend', () => {
      props.onMoveEnd({ lat: map.getCenter().lat, lng: map.getCenter().lng }, map.getZoom());
    });
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      originMarkerRef.current?.remove();
      navMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    routeRef.current = props.route;
    hazardRef.current = props.hazard;
    showHazardRef.current = props.showHazard;
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    ensureRouteLayers(map, props.route, props.hazard, props.showHazard);
  }, [props.route, props.hazard, props.showHazard]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRef.current === props.mapStyle) return;
    styleRef.current = props.mapStyle;
    map.setStyle(props.mapStyle === 'light' ? LIGHT_STYLE : SATELLITE_STYLE);
    map.once('style.load', () => {
      if (props.mapStyle === 'light') tintLightStyle(map);
      ensureRouteLayers(map, routeRef.current, hazardRef.current, showHazardRef.current);
    });
  }, [props.mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    destinationMarkerRef.current?.remove();
    destinationMarkerRef.current = null;
    const route = props.route;
    if (!route || route.geometry.length < 2) return;
    const destination = route.geometry[route.geometry.length - 1];
    const element = createDestinationElement();
    destinationMarkerRef.current = new maplibregl.Marker({ element, anchor: 'bottom' })
      .setLngLat([destination.lng, destination.lat])
      .addTo(map);
    return () => {
      destinationMarkerRef.current?.remove();
      destinationMarkerRef.current = null;
    };
  }, [props.route]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    const rankedById = new Map(props.facilities.map((facility) => [facility.id, facility]));
    const facilities = props.facilities.slice(0, 30);
    for (const facility of facilities) {
      const ranked = rankedById.get(facility.id);
      const element = createFacilityElement(facility, ranked, props.selectedId === facility.id);
      const click = (event: Event) => {
        event.stopPropagation();
        facilityClickRef.current(facility);
      };
      element.addEventListener('click', click);
      element.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') click(event);
      });
      const marker = new maplibregl.Marker({ element, anchor: 'bottom' })
        .setLngLat([facility.location.lng, facility.location.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
    if (props.showCoverageGaps && props.coverageGaps?.length) {
      for (const gap of props.coverageGaps.slice(0, 12)) {
        const element = document.createElement('div');
        element.className = 'ls-gap-marker';
        element.setAttribute('title', 'Coverage gap (modeled)');
        markersRef.current.push(new maplibregl.Marker({ element, anchor: 'center' }).setLngLat([gap.lng, gap.lat]).addTo(map));
      }
    }
    for (const ambulance of props.ambulances.slice(0, 8)) {
      const element = createAmbulanceElement(ambulance);
      const click = (event: Event) => {
        event.stopPropagation();
        ambulanceClickRef.current?.(ambulance);
      };
      element.addEventListener('click', click);
      const marker = new maplibregl.Marker({ element, anchor: 'bottom' })
        .setLngLat([ambulance.location.lng, ambulance.location.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [props.facilities, props.ambulances, props.selectedId, props.coverageGaps, props.showCoverageGaps]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    originMarkerRef.current?.remove();
    if (!props.origin) return;
    originMarkerRef.current = new maplibregl.Marker({ element: createOriginElement(), anchor: 'center' })
      .setLngLat([props.origin.lng, props.origin.lat])
      .addTo(map);
  }, [props.origin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!props.navActive || !props.navPosition) {
      navMarkerRef.current?.remove();
      navMarkerRef.current = null;
      return;
    }
    if (!navMarkerRef.current) {
      const element = document.createElement('div');
      element.className = 'ls-nav-puck';
      navMarkerRef.current = new maplibregl.Marker({ element, anchor: 'center' })
        .setLngLat([props.navPosition.lng, props.navPosition.lat])
        .addTo(map);
    } else {
      navMarkerRef.current.setLngLat([props.navPosition.lng, props.navPosition.lat]);
    }
  }, [props.navActive, props.navPosition]);

  useImperativeHandle(ref, () => ({
    flyTo(location, zoom = 13, pitch) {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({
        center: [location.lng, location.lat],
        zoom,
        pitch: pitch ?? map.getPitch(),
        duration: 1100,
        essential: true,
      });
    },
    fitRoute() {
      const map = mapRef.current;
      const route = routeRef.current;
      if (!map || !route || route.geometry.length < 2) return;
      const [minLng, minLat, maxLng, maxLat] = bboxOf(route.geometry);
      map.fitBounds([[minLng, minLat], [maxLng, maxLat]] as LngLatBoundsLike, {
        padding: { top: 150, bottom: 160, left: 70, right: 70 },
        duration: 1100,
        pitch: 45,
        maxZoom: 15,
      });
    },
    fitFacilities() {
      const map = mapRef.current;
      if (!map) return;
      const points = [
        ...(props.origin ? [props.origin] : []),
        ...props.facilities.slice(0, 5).map((facility) => facility.location),
      ];
      if (points.length === 0) return;
      const [minLng, minLat, maxLng, maxLat] = bboxOf(points);
      map.fitBounds([[minLng, minLat], [maxLng, maxLat]] as LngLatBoundsLike, {
        padding: { top: 170, bottom: 170, left: 80, right: 70 },
        duration: 1000,
        maxZoom: 14,
      });
    },
    zoomIn() {
      mapRef.current?.zoomIn();
    },
    zoomOut() {
      mapRef.current?.zoomOut();
    },
    setPitch(pitch) {
      mapRef.current?.easeTo({ pitch, duration: 450 });
    },
    getCenter() {
      const map = mapRef.current;
      if (!map) return null;
      return { lat: map.getCenter().lat, lng: map.getCenter().lng };
    },
    getSnapshot() {
      const map = mapRef.current;
      if (!map) return null;
      try {
        return map.getCanvas().toDataURL('image/png');
      } catch {
        return null;
      }
    },
  }), [props.origin, props.facilities]);

  useEffect(() => {
    const route = props.route;
    if (!props.navActive || !route || route.geometry.length < 2) return;
    const key = `${route.geometry.length}:${route.distanceKm.toFixed(1)}`;
    if (fittedRouteRef.current === key) return;
    fittedRouteRef.current = key;
    const map = mapRef.current;
    if (!map) return;
    const [minLng, minLat, maxLng, maxLat] = bboxOf(route.geometry);
    map.fitBounds([[minLng, minLat], [maxLng, maxLat]] as LngLatBoundsLike, {
      padding: { top: 150, bottom: 180, left: 70, right: 70 },
      duration: 1200,
      pitch: 45,
      maxZoom: 15,
    });
  }, [props.navActive, props.route]);

  return <div ref={containerRef} className="absolute inset-0 h-full w-full" aria-label="LifeSense map" />;
});

function tintLightStyle(map: MapLibreMap): void {
  try {
    const layers = (map.getStyle().layers ?? []) as Array<{ id: string; type: string }>;
    const background = layers.find((layer) => layer.type === 'background');
    if (background) map.setPaintProperty(background.id, 'background-color', '#FAF7F0');
    for (const layer of layers) {
      if (layer.type === 'water') map.setPaintProperty(layer.id, 'fill-color', '#dcebf7');
      if (layer.type === 'landuse' || layer.type === 'park') {
        map.setPaintProperty(layer.id, 'fill-color', '#eef3e6');
      }
    }
  } catch {
    // Light tint is cosmetic.
  }
}

function ensureRouteLayers(
  map: MapLibreMap,
  route?: RouteResult,
  hazard?: HazardCheck,
  showHazard = false,
): void {
  const routeLayers = ['ls-hazard', 'ls-route-dash', 'ls-route-traffic', 'ls-route-main', 'ls-route-glow'];
  const routeSources = ['ls-route-traffic', 'ls-hazard', 'ls-route'];
  if (!route || route.geometry.length < 2) {
    for (const layer of routeLayers) if (map.getLayer(layer)) map.removeLayer(layer);
    for (const source of routeSources) if (map.getSource(source)) map.removeSource(source);
    return;
  }

  const baseGeojson = {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: route.geometry.map((point) => [point.lng, point.lat]) },
  };
  const base = map.getSource('ls-route') as maplibregl.GeoJSONSource | undefined;
  if (base) base.setData(baseGeojson);
  else map.addSource('ls-route', { type: 'geojson', data: baseGeojson });

  const traffic = map.getSource('ls-route-traffic') as maplibregl.GeoJSONSource | undefined;
  const trafficData = trafficFeatureCollection({ ...route, geometry: route.segments?.length ? route.geometry : [] });
  if (traffic) traffic.setData(trafficData);
  else map.addSource('ls-route-traffic', { type: 'geojson', data: trafficData });

  const hazardData = hazardCorridorFeatures(route, Boolean(showHazard && hazard?.status === 'risk'));
  const hazardSource = map.getSource('ls-hazard') as maplibregl.GeoJSONSource | undefined;
  if (hazardSource) hazardSource.setData(hazardData);
  else map.addSource('ls-hazard', { type: 'geojson', data: hazardData });

  if (!map.getLayer('ls-hazard')) {
    map.addLayer({
      id: 'ls-hazard',
      type: 'line',
      source: 'ls-hazard',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#B45309', 'line-width': 19, 'line-opacity': 0.2, 'line-blur': 5, 'line-dasharray': [2, 2] },
    });
  }
  if (!map.getLayer('ls-route-glow')) {
    map.addLayer({
      id: 'ls-route-glow',
      type: 'line',
      source: 'ls-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#1478E8', 'line-width': 16, 'line-opacity': 0.22, 'line-blur': 8 },
    });
  }
  if (!map.getLayer('ls-route-main')) {
    map.addLayer({
      id: 'ls-route-main',
      type: 'line',
      source: 'ls-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#1478E8', 'line-width': 5, 'line-opacity': 0.96 },
    });
  }
  if (!map.getLayer('ls-route-traffic')) {
    map.addLayer({
      id: 'ls-route-traffic',
      type: 'line',
      source: 'ls-route-traffic',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'level'], 'free', '#1478E8', 'slow', '#F7C233', 'heavy', '#D92D20', '#1478E8'],
        'line-width': 5,
        'line-opacity': 0.98,
      },
    });
  }
  if (!map.getLayer('ls-route-dash')) {
    map.addLayer({
      id: 'ls-route-dash',
      type: 'line',
      source: 'ls-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#FFFFFF',
        'line-width': 1.6,
        'line-opacity': 0.75,
        'line-dasharray': [0, 1.6, 1.8, 0],
      },
    });
  }
}
