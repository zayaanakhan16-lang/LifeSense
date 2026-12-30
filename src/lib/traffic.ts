import type { LatLng, RouteOption, RouteResult, TrafficLevel, TrafficSegment } from '../types';
import { congestionFactor } from './ranking';

export interface GoogleSpeedInterval {
  startPolylinePointIndex?: number;
  endPolylinePointIndex?: number;
  speed?: 'NORMAL' | 'SLOW' | 'TRAFFIC_JAM';
}

export function levelForRatio(ratio: number): TrafficLevel {
  if (ratio < 1.18) return 'free';
  if (ratio < 1.45) return 'slow';
  return 'heavy';
}

export function levelForGoogleSpeed(speed?: string): TrafficLevel {
  if (speed === 'TRAFFIC_JAM') return 'heavy';
  if (speed === 'SLOW') return 'slow';
  return 'free';
}

function levelForDelta(deltaMin: number): TrafficLevel {
  if (deltaMin >= 4) return 'heavy';
  if (deltaMin >= 1.2) return 'slow';
  return 'free';
}

export function segmentsFromGoogleIntervals(
  geometry: LatLng[],
  intervals: GoogleSpeedInterval[],
  staticDurationMin?: number,
  durationMin?: number,
): TrafficSegment[] {
  if (geometry.length < 2 || intervals.length === 0) return [];
  const totalDelay = Math.max(0, (durationMin ?? 0) - (staticDurationMin ?? durationMin ?? 0));
  const segments: TrafficSegment[] = [];
  for (const interval of intervals) {
    const start = Math.max(0, interval.startPolylinePointIndex ?? 0);
    const end = Math.min(geometry.length - 1, interval.endPolylinePointIndex ?? geometry.length - 1);
    if (end - start < 1) continue;
    const level = levelForGoogleSpeed(interval.speed);
    const ratio = level === 'heavy' ? 1.7 : level === 'slow' ? 1.28 : 1;
    const share = totalDelay / intervals.length;
    segments.push({
      coordinates: geometry.slice(start, end + 1),
      level,
      delayRatio: ratio,
      modeled: false,
      ...(share > 0 ? { delayRatio: level === 'free' ? 1 : ratio } : {}),
    });
  }
  return segments;
}

export function modelTrafficSegments(
  geometry: LatLng[],
  hour = new Date().getHours(),
  weatherPenalty = 1,
): TrafficSegment[] {
  if (geometry.length < 2) return [];
  const chunks = Math.min(10, Math.max(3, Math.floor(geometry.length / 5)));
  const factor = congestionFactor(hour) * weatherPenalty;
  const baseRatio = 0.58 + factor * 0.46;
  const segments: TrafficSegment[] = [];
  for (let index = 0; index < chunks; index += 1) {
    const start = Math.floor((index / chunks) * (geometry.length - 1));
    const end = Math.max(start + 1, Math.floor(((index + 1) / chunks) * (geometry.length - 1)));
    const seed = Math.abs(Math.round((geometry[start].lat + geometry[start].lng) * 1000));
    const variation = ((seed + index * 17) % 9 - 4) * 0.025;
    const ratio = Math.max(0.65, baseRatio + variation);
    segments.push({
      coordinates: geometry.slice(start, Math.min(geometry.length, end + 1)),
      level: levelForRatio(ratio),
      delayRatio: Math.round(ratio * 100) / 100,
      modeled: true,
    });
  }
  return segments;
}

export function trafficDelayMinutes(route: RouteResult): number {
  if (route.trafficDelayMin !== undefined) return Math.max(0, route.trafficDelayMin);
  if (!route.segments || route.segments.length === 0) return 0;
  const penalty = route.segments.reduce((total, segment) => total + ((segment.delayRatio ?? 1) - 1), 0);
  if (penalty <= 0) return 0;
  return Math.max(0, route.durationMin * (penalty / Math.max(1, route.segments.length)));
}

export function trafficDelayLevel(route: RouteResult): TrafficLevel {
  return levelForDelta(trafficDelayMinutes(route));
}

export function trafficFeatureCollection(route: RouteResult): GeoJSON.FeatureCollection {
  const segments = route.segments?.length
    ? route.segments
    : [{ coordinates: route.geometry, level: 'free' as TrafficLevel, modeled: route.modeled }];
  return {
    type: 'FeatureCollection',
    features: segments
      .filter((segment) => segment.coordinates.length >= 2)
      .map((segment) => ({
        type: 'Feature',
        properties: { level: segment.level, modeled: segment.modeled },
        geometry: {
          type: 'LineString',
          coordinates: segment.coordinates.map((point) => [point.lng, point.lat]),
        },
      })),
  };
}

export function routeOptionsFromRoutes(routes: RouteResult[]): RouteOption[] {
  const sorted = [...routes].sort((a, b) => a.durationMin - b.durationMin);
  const options: RouteOption[] = [];
  if (sorted[0]) options.push({ id: 'fastest', label: 'Fastest', route: sorted[0] });
  if (sorted[1]) options.push({ id: 'alternate', label: 'Alternate', route: sorted[1] });
  return options;
}

export function hazardCorridorFeatures(route: RouteResult, risk: boolean): GeoJSON.FeatureCollection {
  if (!risk || route.geometry.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { level: 'risk' },
        geometry: {
          type: 'LineString',
          coordinates: route.geometry.map((point) => [point.lng, point.lat]),
        },
      },
    ],
  };
}
