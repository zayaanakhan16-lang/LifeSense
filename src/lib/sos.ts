import type { Capability } from '../types';
import { triage } from './triage';
import type { ConditionId } from '../types';

export type SosStatus = 'new' | 'acknowledged' | 'dispatched' | 'resolved';

export interface SosReport {
  version: 1;
  id: string;
  createdAt: string;
  updatedAt: string;
  condition: ConditionId;
  symptoms: string;
  address: string;
  location: { lat: number; lng: number };
  requiredCapabilities: Capability[];
  reporter?: string;
  notes: string;
  status: SosStatus;
  emergencyNumber: string;
  bestHospitalId?: string;
  bestHospitalName?: string;
  bestHospitalPhone?: string;
  bestHospitalEvidence?: string;
  bestHospitalLocation?: { lat: number; lng: number };
  ambulanceNumber?: string;
  etaMin?: number;
  distanceKm?: number;
  etaSource?: 'google' | 'osrm';
  source: 'patient' | 'imported';
}

export interface SosCreateInput {
  condition: ConditionId;
  symptoms: string;
  address: string;
  location: { lat: number; lng: number };
  emergencyNumber: string;
  reporter?: string;
  notes?: string;
  bestHospitalId?: string;
  bestHospitalName?: string;
  bestHospitalPhone?: string;
  bestHospitalEvidence?: string;
  bestHospitalLocation?: { lat: number; lng: number };
  ambulanceNumber?: string;
  etaMin?: number;
  distanceKm?: number;
  etaSource?: 'google' | 'osrm';
  source?: 'patient' | 'imported';
}

const STORAGE_KEY = 'lifesense.sos.queue';
const STATUS_ORDER: SosStatus[] = ['new', 'acknowledged', 'dispatched', 'resolved'];

export function createSosReport(input: SosCreateInput, now = new Date()): SosReport {
  const stamp = now.toISOString();
  return {
    version: 1,
    id: `sos-${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: stamp,
    updatedAt: stamp,
    condition: input.condition,
    symptoms: input.symptoms.slice(0, 500),
    address: input.address,
    location: input.location,
    requiredCapabilities: triage(input.condition).required,
    reporter: input.reporter?.slice(0, 80),
    notes: (input.notes ?? '').slice(0, 500),
    status: 'new',
    emergencyNumber: input.emergencyNumber,
    bestHospitalId: input.bestHospitalId,
    bestHospitalName: input.bestHospitalName,
    bestHospitalPhone: input.bestHospitalPhone,
    bestHospitalEvidence: input.bestHospitalEvidence,
    bestHospitalLocation: input.bestHospitalLocation,
    ambulanceNumber: input.ambulanceNumber,
    etaMin: input.etaMin,
    distanceKm: input.distanceKm,
    etaSource: input.etaSource,
    source: input.source ?? 'patient',
  };
}

export function transitionSos(report: SosReport, status: SosStatus, now = new Date()): SosReport {
  if (!STATUS_ORDER.includes(status)) return report;
  return { ...report, status, updatedAt: now.toISOString() };
}

export function loadSosQueue(storage: Storage | undefined = typeof localStorage === 'undefined' ? undefined : localStorage): SosReport[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(validateSosReport).filter((item): item is SosReport => Boolean(item)).slice(0, 50);
  } catch {
    return [];
  }
}

export function saveSosQueue(queue: SosReport[], storage: Storage | undefined = typeof localStorage === 'undefined' ? undefined : localStorage): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(queue.slice(0, 50)));
  } catch {
    // Local storage can be unavailable in private mode.
  }
}

export function addSosReport(queue: SosReport[], report: SosReport): SosReport[] {
  return [report, ...queue.filter((item) => item.id !== report.id)].slice(0, 50);
}

export function updateSosStatus(queue: SosReport[], id: string, status: SosStatus): SosReport[] {
  return queue.map((item) => (item.id === id ? transitionSos(item, status) : item));
}

export function validateSosReport(value: unknown): SosReport | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  const condition = typeof data.condition === 'string' && [
    'heart', 'stroke', 'trauma', 'burns', 'maternity', 'child', 'snakebite',
    'breathing', 'poisoning', 'dialysis', 'bleeding', 'general',
  ].includes(data.condition) ? data.condition as ConditionId : null;
  const location = data.location as Record<string, unknown> | undefined;
  if (!condition || !location || typeof location.lat !== 'number' || typeof location.lng !== 'number') return null;
  const status = data.status === 'acknowledged' || data.status === 'dispatched' || data.status === 'resolved' ? data.status : 'new';
  return {
    version: 1,
    id: typeof data.id === 'string' ? data.id : `sos-import-${Date.now()}`,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    condition,
    symptoms: typeof data.symptoms === 'string' ? data.symptoms.slice(0, 500) : '',
    address: typeof data.address === 'string' ? data.address : `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`,
    location: { lat: location.lat, lng: location.lng },
    requiredCapabilities: triage(condition).required,
    reporter: typeof data.reporter === 'string' ? data.reporter.slice(0, 80) : undefined,
    notes: typeof data.notes === 'string' ? data.notes.slice(0, 500) : '',
    status,
    emergencyNumber: typeof data.emergencyNumber === 'string' ? data.emergencyNumber : '',
    bestHospitalId: typeof data.bestHospitalId === 'string' ? data.bestHospitalId : undefined,
    bestHospitalName: typeof data.bestHospitalName === 'string' ? data.bestHospitalName : undefined,
    bestHospitalPhone: typeof data.bestHospitalPhone === 'string' ? data.bestHospitalPhone : undefined,
    bestHospitalEvidence: typeof data.bestHospitalEvidence === 'string' ? data.bestHospitalEvidence : undefined,
    bestHospitalLocation: data.bestHospitalLocation && typeof (data.bestHospitalLocation as Record<string, unknown>).lat === 'number' && typeof (data.bestHospitalLocation as Record<string, unknown>).lng === 'number' ? data.bestHospitalLocation as { lat: number; lng: number } : undefined,
    ambulanceNumber: typeof data.ambulanceNumber === 'string' ? data.ambulanceNumber : undefined,
    etaMin: typeof data.etaMin === 'number' ? data.etaMin : undefined,
    distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : undefined,
    etaSource: data.etaSource === 'google' || data.etaSource === 'osrm' ? data.etaSource : undefined,
    source: data.source === 'imported' ? 'imported' : 'patient',
  };
}

function encodeBase64(value: string): string {
  if (typeof btoa === 'function') {
    return btoa(unescape(encodeURIComponent(value))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  return Buffer.from(value, 'utf8').toString('base64url');
}

function decodeBase64(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  if (typeof atob === 'function') {
    return decodeURIComponent(escape(atob(normalized)));
  }
  return Buffer.from(normalized, 'base64').toString('utf8');
}

export function encodeSos(report: SosReport): string {
  return encodeBase64(JSON.stringify(report));
}

export function decodeSos(code: string): SosReport | null {
  try {
    return validateSosReport(JSON.parse(decodeBase64(code.trim())));
  } catch {
    return null;
  }
}

export function sosShareLink(report: SosReport, href = typeof location === 'undefined' ? '' : location.href): string {
  try {
    const url = new URL(href);
    url.searchParams.set('sos', encodeSos(report));
    return url.toString();
  } catch {
    return `?sos=${encodeSos(report)}`;
  }
}

export function buildSosSummary(report: SosReport, hospitalPhoneNote = 'not published - call emergency'): string {
  const lines = [
    'LifeSense Emergency Summary',
    `Time: ${new Date(report.createdAt).toLocaleString()}`,
    `Situation: ${report.condition}${report.symptoms ? ` - ${report.symptoms}` : ''}`,
    `Location: ${report.address} (${report.location.lat.toFixed(5)}, ${report.location.lng.toFixed(5)})`,
    `Pin: https://www.google.com/maps/search/?api=1&query=${report.location.lat},${report.location.lng}`,
    `Required capability: ${report.requiredCapabilities.join(', ')}`,
    `Emergency number: ${report.emergencyNumber}`,
    ...(report.ambulanceNumber ? [`Ambulance: ${report.ambulanceNumber}`] : []),
  ];
  if (report.bestHospitalName) {
    lines.push(
      `Destination: ${report.bestHospitalName}`,
      `Evidence: ${(report.bestHospitalEvidence ?? 'UNVERIFIED').replaceAll('_', ' ')}`,
      `Estimate: ${report.etaMin ? Math.round(report.etaMin) : '-'} min${report.distanceKm ? `, ${report.distanceKm.toFixed(1)} km` : ''} (${report.etaSource === 'google' ? 'Google traffic-aware' : 'OSRM modeled'})`,
      `Hospital phone: ${report.bestHospitalPhone ?? hospitalPhoneNote}`,
      `Hospital pin: ${report.bestHospitalLocation ? `https://www.google.com/maps/search/?api=1&query=${report.bestHospitalLocation.lat},${report.bestHospitalLocation.lng}` : report.bestHospitalId ? `id ${report.bestHospitalId}` : ''}`,
    );
  }
  lines.push('Public-data navigator. Capability must be verified by phone call. Not a diagnosis.');
  return lines.join('\n');
}

export function statusRank(status: SosStatus): number {
  return STATUS_ORDER.indexOf(status);
}
