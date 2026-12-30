export type ConditionId =
  | 'heart'
  | 'stroke'
  | 'trauma'
  | 'burns'
  | 'maternity'
  | 'child'
  | 'snakebite'
  | 'breathing'
  | 'poisoning'
  | 'dialysis'
  | 'bleeding'
  | 'general';

export type Capability =
  | 'emergency'
  | 'cardiology'
  | 'cath_lab'
  | 'icu'
  | 'stroke_unit'
  | 'neurology'
  | 'trauma'
  | 'surgery'
  | 'orthopaedics'
  | 'blood_bank'
  | 'burns'
  | 'obstetrics'
  | 'gynaecology'
  | 'maternity'
  | 'paediatrics'
  | 'pulmonology'
  | 'dialysis'
  | 'nephrology';

export type EvidenceBadge =
  | 'OSM_DOCUMENTED'
  | 'GOOGLE_PHONE_VERIFIED'
  | 'NAME_INFERRED'
  | 'UNVERIFIED';

export type AppMode = 'agency' | 'sos';
export type DataProvider = 'google' | 'osm';
export type RouteProvider = 'google' | 'osrm';
export type TrafficLevel = 'free' | 'slow' | 'heavy';

export interface TrafficSegment {
  coordinates: LatLng[];
  level: TrafficLevel;
  delayRatio?: number;
  modeled: boolean;
}

export interface PhotoInfo {
  url: string;
  attribution: string;
  source: 'google' | 'wikimedia' | 'none';
  pageUrl?: string;
}

export type HazardStatus = 'clear' | 'risk' | 'unavailable';

export interface HazardCheck {
  status: HazardStatus;
  source: 'sentinel-1' | 'sentinel-2' | 'open-meteo' | 'none';
  headline: string;
  detail: string;
  floodProxy: boolean;
  rainMm?: number;
  sentinelSceneId?: string;
  sentinelDate?: string;
  sentinelCloud?: number;
  sentinel2SceneId?: string;
  sentinel2Date?: string;
  sentinel2Cloud?: number;
  checkedAt: string;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Facility {
  id: string;
  name: string;
  location: LatLng;
  address?: string;
  phone?: string;
  website?: string;
  types: string[];
  tags: Record<string, string>;
  capabilities: Capability[];
  evidence: EvidenceBadge;
  documentedEmergency: boolean;
  openNow?: boolean;
  permanentlyClosed?: boolean;
  openingHours?: string;
  source: DataProvider;
  ambulance?: boolean;
  distanceKm?: number;
  photo?: PhotoInfo;
}

export type RankLabel = 'best' | 'backup' | 'nearest' | 'other';

export interface ScoreBreakdown {
  capability: number;
  speed: number;
  proximity: number;
  openBonus: number;
  total: number;
}

export type Maneuver =
  | 'depart'
  | 'arrive'
  | 'left'
  | 'right'
  | 'slight-left'
  | 'slight-right'
  | 'straight'
  | 'uturn'
  | 'roundabout'
  | 'merge'
  | 'ramp'
  | 'continue';

export interface NavStep {
  instruction: string;
  maneuver: Maneuver;
  road?: string;
  distanceM: number;
  durationS: number;
  location: LatLng;
  cumulativeM: number;
}

export interface RouteResult {
  geometry: LatLng[];
  distanceKm: number;
  durationMin: number;
  provider: RouteProvider;
  trafficAware: boolean;
  modeled: boolean;
  steps: NavStep[];
  weatherPenalty?: number;
  segments?: TrafficSegment[];
  trafficDelayMin?: number;
  staticDurationMin?: number;
}

export type RouteOptionId = 'fastest' | 'alternate' | 'flood-safe';

export interface RouteOption {
  id: RouteOptionId;
  label: string;
  route: RouteResult;
}

export interface RankedFacility extends Facility {
  rank: RankLabel;
  score: ScoreBreakdown;
  etaMin: number;
  route?: RouteResult;
  warning?: 'missing-capability' | 'closed';
  rankMemo: string;
  aiReason?: string;
}

export interface PlaceResult {
  name: string;
  label: string;
  location: LatLng;
  countryCode?: string;
  countryName?: string;
}

export interface CountryEmergency {
  name: string;
  general: string;
  ambulance: string;
  police: string;
  fire: string;
}

export interface AppSettings {
  lang: string;
  units: 'km' | 'mi';
  radiusKm: number;
  groqKey?: string;
}

export interface SearchOrigin extends LatLng {
  label: string;
  countryCode?: string;
  countryName?: string;
}
