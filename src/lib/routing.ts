import type { Facility, LatLng, RouteProvider, RouteResult } from '../types';
import { sessionCostGuard } from './costGuard';
import { hasGoogleKey } from './config';
import { haversineKm } from './geo';
import { straightLineFallback } from './nav';
import { routeGoogle, routeGoogleAlternatives } from './providers/google';
import { routeOsrm, routeOsrmAlternatives } from './providers/osrm';
import { modelTrafficSegments } from './traffic';
import { congestionFactor } from './ranking';

export interface RouteBatch {
  etaByFacility: Record<string, number>;
  routeByFacility: Record<string, RouteResult>;
  provider: RouteProvider;
  failed: string[];
}

export async function getRoute(
  origin: LatLng,
  destination: LatLng,
  weatherPenalty = 1,
): Promise<{ route: RouteResult; warning?: string }> {
  if (hasGoogleKey() && sessionCostGuard.spend('route')) {
    try {
      return { route: await routeGoogle(origin, destination) };
    } catch {
      // Fall through to OSRM; the UI labels ETA as modeled.
    }
  }
  if (sessionCostGuard.spend('route')) {
    try {
      return { route: await routeOsrm(origin, destination, weatherPenalty) };
    } catch {
      // Last-resort straight line, still explicitly modeled.
    }
  }
  const route = straightLineFallback(origin, destination);
  route.durationMin *= congestionFactor(new Date().getHours()) * weatherPenalty;
  route.segments = modelTrafficSegments(route.geometry, new Date().getHours(), weatherPenalty);
  route.trafficDelayMin = Math.max(0, route.durationMin - route.durationMin / (congestionFactor(new Date().getHours()) * weatherPenalty));
  return {
    route,
    warning: 'straight-line-fallback',
  };
}

export async function routeCandidates(
  origin: LatLng,
  facilities: Facility[],
  weatherPenalty = 1,
  maxCandidates = 8,
): Promise<RouteBatch> {
  const candidates = [...facilities]
    .sort((a, b) => (a.distanceKm ?? haversineKm(origin, a.location)) - (b.distanceKm ?? haversineKm(origin, b.location)))
    .slice(0, maxCandidates);
  const etaByFacility: Record<string, number> = {};
  const routeByFacility: Record<string, RouteResult> = {};
  const failed: string[] = [];
  let provider: RouteProvider = hasGoogleKey() ? 'google' : 'osrm';

  const results = await Promise.allSettled(candidates.map(async (facility) => {
    const result = await getRoute(origin, facility.location, weatherPenalty);
    return { facility, route: result.route, warning: result.warning };
  }));

  for (const result of results) {
    if (result.status !== 'fulfilled') {
      if (result.reason instanceof Error) failed.push(result.reason.message);
      continue;
    }
    const { facility, route } = result.value;
    etaByFacility[facility.id] = route.durationMin;
    routeByFacility[facility.id] = route;
    provider = route.provider;
  }

  if (Object.keys(routeByFacility).length === 0) {
    for (const facility of facilities) {
      etaByFacility[facility.id] = Math.max(2, ((facility.distanceKm ?? 1) / 30) * 60 * congestionFactor(new Date().getHours()) * weatherPenalty);
    }
    provider = 'osrm';
  }

  return { etaByFacility, routeByFacility, provider, failed };
}

export async function getRouteAlternatives(
  origin: LatLng,
  destination: LatLng,
  weatherPenalty = 1,
): Promise<{ routes: RouteResult[]; warning?: string }> {
  if (hasGoogleKey() && sessionCostGuard.spend('route')) {
    try {
      return { routes: await routeGoogleAlternatives(origin, destination) };
    } catch {
      // Fall through to the modeled OSRM alternative.
    }
  }
  if (sessionCostGuard.spend('route')) {
    try {
      return { routes: await routeOsrmAlternatives(origin, destination, weatherPenalty) };
    } catch {
      // Last-resort straight line, still explicitly modeled.
    }
  }
  const route = straightLineFallback(origin, destination);
  route.segments = modelTrafficSegments(route.geometry, new Date().getHours(), weatherPenalty);
  route.trafficDelayMin = 0;
  return { routes: [route], warning: 'straight-line-fallback' };
}
