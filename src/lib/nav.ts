import type { LatLng, Maneuver, NavStep, RouteResult } from '../types';
import type { MessageKey } from '../i18n';
import { haversineKm, snapToRoute } from './geo';

export const MANEUVER_KEY: Record<Maneuver, MessageKey> = {
  depart: 'nav.depart',
  arrive: 'nav.arrive',
  left: 'nav.turn.left',
  right: 'nav.turn.right',
  'slight-left': 'nav.turn.slightLeft',
  'slight-right': 'nav.turn.slightRight',
  straight: 'nav.turn.straight',
  uturn: 'nav.turn.uturn',
  roundabout: 'nav.turn.roundabout',
  merge: 'nav.turn.merge',
  ramp: 'nav.turn.ramp',
  continue: 'nav.turn.continue',
};

export function cumulativeSteps(steps: Omit<NavStep, 'cumulativeM'>[]): NavStep[] {
  let total = 0;
  return steps.map((step) => {
    total += step.distanceM;
    return { ...step, cumulativeM: total };
  });
}

export function parseOsrmSteps(steps: Array<{
  distance?: number;
  duration?: number;
  name?: string;
  maneuver?: { type?: string; modifier?: string; location?: [number, number] };
}>): NavStep[] {
  const parsed: Omit<NavStep, 'cumulativeM'>[] = [];
  for (const step of steps) {
    const maneuver = step.maneuver ?? {};
    const type = maneuver.type ?? 'continue';
    if (type === 'arrive') {
      parsed.push({
        instruction: 'Arrive',
        maneuver: 'arrive',
        road: step.name || undefined,
        distanceM: 0,
        durationS: 0,
        location: coord(maneuver.location),
      });
      continue;
    }
    parsed.push({
      instruction: step.name ? `on ${step.name}` : 'Continue',
      maneuver: mapOsrmManeuver(type, maneuver.modifier),
      road: step.name || undefined,
      distanceM: step.distance ?? 0,
      durationS: step.duration ?? 0,
      location: coord(maneuver.location),
    });
  }
  return cumulativeSteps(parsed);
}

export function parseGoogleSteps(steps: Array<{
  distanceMeters?: number;
  staticDuration?: string;
  navigationInstruction?: { maneuver?: string; instructions?: string };
  startLocation?: { latLng?: { latitude?: number; longitude?: number } };
}>): NavStep[] {
  const parsed: Omit<NavStep, 'cumulativeM'>[] = [];
  for (const step of steps) {
    const nav = step.navigationInstruction ?? {};
    const lat = step.startLocation?.latLng?.latitude ?? 0;
    const lng = step.startLocation?.latLng?.longitude ?? 0;
    parsed.push({
      instruction: nav.instructions ?? '',
      maneuver: mapGoogleManeuver(nav.maneuver, nav.instructions),
      road: extractRoad(nav.instructions),
      distanceM: step.distanceMeters ?? 0,
      durationS: parseDuration(step.staticDuration),
      location: { lat, lng },
    });
  }
  return cumulativeSteps(parsed);
}

function coord(location?: [number, number]): LatLng {
  if (!location || location.length < 2) return { lat: 0, lng: 0 };
  return { lat: location[1], lng: location[0] };
}

function parseDuration(value?: string): number {
  if (!value) return 0;
  const match = /^([\d.]+)s$/.exec(value);
  return match ? Number(match[1]) : 0;
}

function extractRoad(instruction?: string): string | undefined {
  if (!instruction) return undefined;
  const match = /(?:onto|on|toward|towards|at)\s+([^,.;]+)/i.exec(instruction);
  return match?.[1]?.trim();
}

export function mapOsrmManeuver(type: string, modifier?: string): Maneuver {
  if (type === 'depart') return 'depart';
  if (type === 'arrive') return 'arrive';
  if (type === 'roundabout' || type === 'rotary') return 'roundabout';
  if (type === 'merge') return 'merge';
  if (type === 'on ramp' || type === 'off ramp' || type === 'ramp') return 'ramp';
  if (type === 'turn' || type === 'end of road' || type === 'fork') {
    if (modifier === 'uturn') return 'uturn';
    if (modifier?.includes('slight left')) return 'slight-left';
    if (modifier?.includes('slight right')) return 'slight-right';
    if (modifier?.includes('left')) return 'left';
    if (modifier?.includes('right')) return 'right';
    return 'straight';
  }
  if (type === 'new name' || type === 'continue') return 'continue';
  return 'continue';
}

export function mapGoogleManeuver(maneuver?: string, instructions?: string): Maneuver {
  const value = (maneuver ?? '').toUpperCase();
  if (value.includes('DEPART')) return 'depart';
  if (value.includes('ARRIVE')) return 'arrive';
  if (value.includes('ROUNDABOUT')) return 'roundabout';
  if (value.includes('MERGE')) return 'merge';
  if (value.includes('RAMP')) return 'ramp';
  if (value.includes('UTURN')) return 'uturn';
  if (value.includes('SLIGHT_LEFT')) return 'slight-left';
  if (value.includes('SLIGHT_RIGHT')) return 'slight-right';
  if (value.includes('LEFT')) return 'left';
  if (value.includes('RIGHT')) return 'right';
  if (value.includes('STRAIGHT')) return 'straight';
  const text = (instructions ?? '').toLowerCase();
  if (text.includes('roundabout')) return 'roundabout';
  if (text.includes('slight left')) return 'slight-left';
  if (text.includes('slight right')) return 'slight-right';
  if (text.includes('left')) return 'left';
  if (text.includes('right')) return 'right';
  return 'continue';
}

export interface NavProgress {
  stepIndex: number;
  distanceToManeuverKm: number;
  remainingKm: number;
  remainingMin: number;
  fraction: number;
  snapped: LatLng;
  arrived: boolean;
}

export function progressOnRoute(point: LatLng, route: RouteResult): NavProgress {
  const snap = snapToRoute(point, route.geometry);
  const alongM = snap.alongKm * 1000;
  let stepIndex = route.steps.findIndex((step) => step.cumulativeM >= alongM && step.maneuver !== 'depart');
  if (stepIndex < 0) stepIndex = Math.max(0, route.steps.length - 1);
  const nextStep = route.steps[stepIndex];
  const remainingKm = Math.max(0, route.distanceKm - snap.alongKm);
  const fraction = route.distanceKm > 0 ? Math.min(1, snap.alongKm / route.distanceKm) : 1;
  return {
    stepIndex,
    distanceToManeuverKm: Math.max(0, (nextStep?.cumulativeM ?? alongM) / 1000 - snap.alongKm),
    remainingKm,
    remainingMin: Math.max(0, route.durationMin * (1 - fraction)),
    fraction,
    snapped: snap.location,
    arrived: remainingKm < 0.03,
  };
}

export function routeFromGeometry(
  geometry: LatLng[],
  distanceKm: number,
  durationMin: number,
  provider: RouteResult['provider'],
  steps: NavStep[] = [],
  weatherPenalty = 1,
): RouteResult {
  return {
    geometry,
    distanceKm,
    durationMin,
    provider,
    trafficAware: provider === 'google',
    modeled: provider !== 'google',
    steps,
    weatherPenalty,
  };
}

export function straightLineFallback(
  origin: LatLng,
  destination: LatLng,
  provider: RouteResult['provider'] = 'osrm',
): RouteResult {
  const distance = haversineKm(origin, destination) * 1.25;
  return routeFromGeometry(
    [origin, destination],
    distance,
    Math.max(3, (distance / 30) * 60),
    provider,
    [],
  );
}
