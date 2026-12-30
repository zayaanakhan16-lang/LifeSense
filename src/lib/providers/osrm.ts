import type { LatLng, RouteResult } from '../../types';
import { decodePolyline, routeLengthKm } from '../geo';
import { parseOsrmSteps } from '../nav';
import { fetchJson } from '../http';
import { OSRM_URL } from '../config';
import { congestionFactor } from '../ranking';
import { modelTrafficSegments } from '../traffic';

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: { coordinates: Array<[number, number]> };
  legs?: Array<{
    steps?: Array<{
      distance?: number;
      duration?: number;
      name?: string;
      maneuver?: { type?: string; modifier?: string; location?: [number, number] };
    }>;
  }>;
}

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: { coordinates: Array<[number, number]> };
  legs?: Array<{
    steps?: Array<{
      distance?: number;
      duration?: number;
      name?: string;
      maneuver?: { type?: string; modifier?: string; location?: [number, number] };
    }>;
  }>;
}

function parseOsrmRoute(route: OsrmRoute, weatherPenalty: number, hour: number): RouteResult {
  const geometry: LatLng[] = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const freeFlowMin = route.duration / 60;
  const durationMin = Math.max(1, freeFlowMin * congestionFactor(hour) * weatherPenalty);
  const steps = parseOsrmSteps(route.legs?.[0]?.steps ?? []);
  return {
    geometry,
    distanceKm: route.distance / 1000 || routeLengthKm(geometry),
    durationMin,
    staticDurationMin: freeFlowMin,
    trafficDelayMin: Math.max(0, durationMin - freeFlowMin),
    provider: 'osrm',
    trafficAware: false,
    modeled: true,
    steps,
    weatherPenalty,
    segments: modelTrafficSegments(geometry, hour, weatherPenalty),
  };
}

export async function routeOsrmAlternatives(
  origin: LatLng,
  destination: LatLng,
  weatherPenalty = 1,
  hour = new Date().getHours(),
): Promise<RouteResult[]> {
  const url = `${OSRM_URL}/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true&alternatives=true`;
  const data = await fetchJson<{ code: string; routes?: OsrmRoute[] }>(url, {}, 16000);
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error('OSRM returned no route');
  return data.routes
    .map((route) => parseOsrmRoute(route, weatherPenalty, hour))
    .sort((a, b) => a.durationMin - b.durationMin);
}

export async function routeOsrm(
  origin: LatLng,
  destination: LatLng,
  weatherPenalty = 1,
  hour = new Date().getHours(),
): Promise<RouteResult> {
  return (await routeOsrmAlternatives(origin, destination, weatherPenalty, hour))[0];
}

export function routeFromOsrmPolyline(encoded: string): LatLng[] {
  return decodePolyline(encoded);
}
