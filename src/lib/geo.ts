import { lineString, nearestPointOnLine, along, length } from '@turf/turf';
import type { LatLng } from '../types';

const EARTH_KM = 6371.0088;

export function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function routeLengthKm(geometry: LatLng[]): number {
  let total = 0;
  for (let i = 1; i < geometry.length; i += 1) total += haversineKm(geometry[i - 1], geometry[i]);
  return total;
}

export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}

export function encodePolyline(points: LatLng[]): string {
  let output = '';
  let prevLat = 0;
  let prevLng = 0;
  for (const point of points) {
    const lat = Math.round(point.lat * 1e5);
    const lng = Math.round(point.lng * 1e5);
    output += encodeValue(lat - prevLat) + encodeValue(lng - prevLng);
    prevLat = lat;
    prevLng = lng;
  }
  return output;
}

function encodeValue(value: number): string {
  let v = value < 0 ? ~(value << 1) : value << 1;
  let out = '';
  while (v >= 0x20) {
    out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
    v >>= 5;
  }
  out += String.fromCharCode(v + 63);
  return out;
}

export function pointAtFraction(geometry: LatLng[], fraction: number): LatLng {
  if (geometry.length === 0) return { lat: 0, lng: 0 };
  if (geometry.length === 1) return geometry[0];
  const line = lineString(geometry.map((p) => [p.lng, p.lat]));
  const total = length(line, { units: 'kilometers' });
  const target = Math.max(0, Math.min(1, fraction)) * total;
  const point = along(line, target, { units: 'kilometers' });
  const [lng, lat] = point.geometry.coordinates;
  return { lat, lng };
}

export interface SnapResult {
  location: LatLng;
  alongKm: number;
  index: number;
}

export function snapToRoute(point: LatLng, geometry: LatLng[]): SnapResult {
  if (geometry.length < 2) {
    return { location: geometry[0] ?? point, alongKm: 0, index: 0 };
  }
  const line = lineString(geometry.map((p) => [p.lng, p.lat]));
  const snapped = nearestPointOnLine(line, [point.lng, point.lat], { units: 'kilometers' });
  const [lng, lat] = snapped.geometry.coordinates;
  const rawAlong = Number(snapped.properties.location);
  let alongKm = Number.isFinite(rawAlong) ? rawAlong : 0;
  const index = Number(snapped.properties.index ?? 0);
  if (!Number.isFinite(rawAlong)) {
    for (let i = 1; i <= index && i < geometry.length; i += 1) {
      alongKm += haversineKm(geometry[i - 1], geometry[i]);
    }
    if (geometry[index]) alongKm += haversineKm(geometry[index], { lat, lng });
  }
  return { location: { lat, lng }, alongKm, index };
}

export function bboxOf(points: LatLng[]): [number, number, number, number] {
  const lngs = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

export function formatDistance(km: number, units: 'km' | 'mi'): string {
  if (!Number.isFinite(km)) return '—';
  if (units === 'mi') {
    const mi = km * 0.621371;
    return mi < 0.1 ? `${Math.round(mi * 5280)} ft` : `${mi.toFixed(mi < 10 ? 1 : 0)} mi`;
  }
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

export function formatEta(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—';
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))}`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h} h ${m} min`;
}

export function formatStepDistance(meters: number, units: 'km' | 'mi'): string {
  return formatDistance(meters / 1000, units);
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}
