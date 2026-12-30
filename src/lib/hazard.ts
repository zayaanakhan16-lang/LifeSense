import type { HazardCheck, LatLng, RouteResult } from '../types';
import { bboxOf } from './geo';
import { fetchJson } from './http';

const EARTH_SEARCH = 'https://earth-search.aws.element84.com/v1/search';
const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

export interface SentinelSceneInfo {
  id: string;
  datetime?: string;
  cloudCover?: number;
  collection: string;
}

interface StacResponse {
  features?: Array<{
    id: string;
    properties?: { datetime?: string; 'eo:cloud_cover'?: number };
  }>;
}

export interface HazardInput {
  rainMm?: number;
  sentinel1?: SentinelSceneInfo;
  sentinel2?: SentinelSceneInfo;
  rainAvailable: boolean;
}

export const RAIN_RISK_MM = 8;

export function assessHazard(input: HazardInput): HazardCheck {
  const rainMm = input.rainMm ?? 0;
  const checkedAt = new Date().toISOString();
  const scene = input.sentinel1;
  const scene2 = input.sentinel2;
  const sceneDetail = scene
    ? `Sentinel-1 scene ${scene.id} (${scene.datetime?.slice(0, 10) ?? 'date unknown'}) intersects the route corridor. SAR water-index thresholding is not applied in this build.`
    : 'No recent Sentinel-1 scene intersects the route corridor.';
  const s2Detail = scene2
    ? ` Latest Sentinel-2 L2A scene ${scene2.id}${scene2.datetime ? ` (${scene2.datetime.slice(0, 10)})` : ''}${scene2.cloudCover !== undefined ? `, ${Math.round(scene2.cloudCover)}% cloud` : ''}.`
    : '';

  if (input.rainAvailable && rainMm >= RAIN_RISK_MM) {
    return {
      status: 'risk',
      source: 'open-meteo',
      headline: `Flood risk proxy: ${Math.round(rainMm)} mm rain forecast`,
      detail: `Open-Meteo forecasts ${Math.round(rainMm)} mm within the next six hours. This is a rain-flood proxy, not a Sentinel water-extent map. ${sceneDetail}${s2Detail}`,
      floodProxy: true,
      rainMm,
      sentinelSceneId: scene?.id,
      sentinelDate: scene?.datetime,
      sentinel2SceneId: scene2?.id,
      sentinel2Date: scene2?.datetime,
      sentinel2Cloud: scene2?.cloudCover,
      checkedAt,
    };
  }

  if (!input.rainAvailable || !scene) {
    return {
      status: 'unavailable',
      source: 'none',
      headline: input.rainAvailable ? 'Sentinel scene unavailable' : 'Hazard check unavailable',
      detail: `${input.rainAvailable ? `Open-Meteo rain proxy: ${Math.round(rainMm)} mm.` : 'Open-Meteo rain forecast did not respond.'} ${sceneDetail}${s2Detail} No hazard can be certified.`,
      floodProxy: false,
      rainMm: input.rainAvailable ? rainMm : undefined,
      sentinelSceneId: scene?.id,
      sentinelDate: scene?.datetime,
      sentinel2SceneId: scene2?.id,
      sentinel2Date: scene2?.datetime,
      sentinel2Cloud: scene2?.cloudCover,
      checkedAt,
    };
  }

  return {
    status: 'clear',
    source: 'sentinel-1',
    headline: 'Hazard check: clear (rain proxy)',
    detail: `Open-Meteo forecasts ${Math.round(rainMm)} mm within six hours, below the ${RAIN_RISK_MM} mm proxy threshold. ${sceneDetail}${s2Detail} This is not a flood guarantee; verify locally.`,
    floodProxy: false,
    rainMm,
    sentinelSceneId: scene.id,
    sentinelDate: scene.datetime,
    sentinelCloud: scene.cloudCover,
    sentinel2SceneId: scene2?.id,
    sentinel2Date: scene2?.datetime,
    sentinel2Cloud: scene2?.cloudCover,
    checkedAt,
  };
}

export async function latestSentinelScene(
  bbox: [number, number, number, number],
  collection: 'sentinel-1-grd' | 'sentinel-2-l2a',
): Promise<SentinelSceneInfo | undefined> {
  try {
    const body = {
      collections: [collection],
      bbox,
      limit: 1,
      sortby: [{ field: 'properties.datetime', direction: 'desc' }],
      ...(collection === 'sentinel-2-l2a' ? { query: { 'eo:cloud_cover': { lt: 35 } } } : {}),
    };
    const data = await fetchJson<StacResponse>(EARTH_SEARCH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }, 9000);
    const feature = data.features?.[0];
    if (!feature) return undefined;
    return {
      id: feature.id,
      datetime: feature.properties?.datetime,
      cloudCover: feature.properties?.['eo:cloud_cover'],
      collection,
    };
  } catch {
    return undefined;
  }
}

export async function forecastRainMm(location: LatLng): Promise<number | undefined> {
  try {
    const url = new URL(OPEN_METEO);
    url.searchParams.set('latitude', String(location.lat));
    url.searchParams.set('longitude', String(location.lng));
    url.searchParams.set('hourly', 'precipitation');
    url.searchParams.set('forecast_days', '1');
    url.searchParams.set('timezone', 'auto');
    const data = await fetchJson<{ hourly?: { precipitation?: number[] } }>(url.toString(), {}, 7000);
    const values = (data.hourly?.precipitation ?? []).slice(0, 6);
    if (values.length === 0) return undefined;
    return Math.round(values.reduce((total, value) => total + (value ?? 0), 0) * 10) / 10;
  } catch {
    return undefined;
  }
}

const hazardCache = new Map<string, { value: HazardCheck; expires: number }>();

export function routeCorridorBbox(route: RouteResult): [number, number, number, number] {
  const [minLng, minLat, maxLng, maxLat] = bboxOf(route.geometry);
  const pad = 0.015;
  return [minLng - pad, minLat - pad, maxLng + pad, maxLat + pad];
}

export async function checkRouteHazard(route: RouteResult): Promise<HazardCheck> {
  if (route.geometry.length === 0) {
    return {
      status: 'unavailable',
      source: 'none',
      headline: 'Hazard check unavailable',
      detail: 'No route geometry to check.',
      floodProxy: false,
      checkedAt: new Date().toISOString(),
    };
  }
  const bbox = routeCorridorBbox(route);
  const key = bbox.map((value) => value.toFixed(2)).join(',');
  const cached = hazardCache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;

  const [sentinel1, sentinel2, rain] = await Promise.all([
    latestSentinelScene(bbox, 'sentinel-1-grd'),
    latestSentinelScene(bbox, 'sentinel-2-l2a'),
    forecastRainMm(route.geometry[Math.floor(route.geometry.length / 2)]),
  ]);
  const value = assessHazard({
    rainMm: rain,
    rainAvailable: rain !== undefined,
    sentinel1,
    sentinel2,
  });
  hazardCache.set(key, { value, expires: Date.now() + 15 * 60 * 1000 });
  return value;
}
