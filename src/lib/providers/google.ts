import type { Facility, LatLng, RouteResult } from '../../types';
import { deriveCapabilityEvidence } from '../evidence';
import { decodePolyline, isValidLatLng, routeLengthKm } from '../geo';
import { parseGoogleSteps } from '../nav';
import { googlePhotoUrl } from '../photos';
import { segmentsFromGoogleIntervals, type GoogleSpeedInterval } from '../traffic';
import { fetchJson } from '../http';
import { GOOGLE_MAPS_API_KEY, GOOGLE_PROXY_URL, googleEndpoint } from '../config';

const NEARBY_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.location',
  'places.formattedAddress',
  'places.types',
  'places.businessStatus',
  'places.currentOpeningHours.openNow',
  'places.regularOpeningHours.weekdayDescriptions',
  'places.photos.name',
].join(',');

const DETAILS_FIELD_MASK = [
  'id',
  'displayName',
  'formattedAddress',
  'nationalPhoneNumber',
  'internationalPhoneNumber',
  'websiteUri',
  'location',
  'types',
  'businessStatus',
  'currentOpeningHours.openNow',
  'regularOpeningHours.weekdayDescriptions',
  'photos.name',
].join(',');

interface GooglePlace {
  id: string;
  displayName?: { text?: string };
  location?: { latitude?: number; longitude?: number };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  types?: string[];
  businessStatus?: string;
  currentOpeningHours?: { openNow?: boolean };
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  photos?: Array<{ name?: string }>;
}

export interface GoogleNearbyResult {
  facilities: Facility[];
  attribution: string;
}

function headers(fieldMask: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
    'X-Goog-FieldMask': fieldMask,
  };
}

export async function searchNearbyGoogle(
  center: LatLng,
  radiusM: number,
  sessionToken?: string,
): Promise<GoogleNearbyResult> {
  if (!GOOGLE_MAPS_API_KEY) throw new Error('Google key not configured');
  const body = {
    includedTypes: ['hospital', 'general_hospital', 'medical_center', 'medical_clinic'],
    maxResultCount: 20,
    locationRestriction: {
      circle: {
        center: { latitude: center.lat, longitude: center.lng },
        radius: Math.min(50000, Math.max(500, radiusM)),
      },
    },
    languageCode: 'en',
    ...(sessionToken ? { sessionToken } : {}),
  };
  const data = await fetchJson<{ places?: GooglePlace[] }>(
    googleEndpoint('/v1/places:searchNearby'),
    { method: 'POST', headers: headers(NEARBY_FIELD_MASK), body: JSON.stringify(body) },
    18000,
  );
  const facilities: Facility[] = [];
  for (const place of data.places ?? []) {
    const lat = place.location?.latitude;
    const lng = place.location?.longitude;
    const location = { lat: lat ?? 0, lng: lng ?? 0 };
    if (!isValidLatLng(location.lat, location.lng)) continue;
    const types = place.types ?? [];
    const evidence = deriveCapabilityEvidence({
      source: 'google',
      name: place.displayName?.text ?? 'Hospital',
      types,
      tags: {},
    });
    facilities.push({
      id: `google:${place.id}`,
      name: place.displayName?.text ?? 'Hospital',
      location,
      address: place.formattedAddress,
      types,
      tags: {},
      capabilities: evidence.capabilities,
      evidence: evidence.evidence,
      documentedEmergency: evidence.documentedEmergency,
      openNow: place.currentOpeningHours?.openNow,
      permanentlyClosed: place.businessStatus === 'CLOSED_PERMANENTLY',
      openingHours: place.regularOpeningHours?.weekdayDescriptions?.join(' · '),
      source: 'google',
      photo: photoInfo(place),
    });
  }
  return { facilities, attribution: 'Google Places' };
}

export async function fetchGoogleDetails(placeId: string): Promise<Partial<Facility> | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;
  const id = placeId.replace(/^google:/, '');
  const data = await fetchJson<GooglePlace>(
    googleEndpoint(`/v1/places/${encodeURIComponent(id)}`),
    { method: 'GET', headers: headers(DETAILS_FIELD_MASK) },
    15000,
  );
  const phone = data.nationalPhoneNumber || data.internationalPhoneNumber;
  const temp = deriveCapabilityEvidence({
    source: 'google',
    name: data.displayName?.text ?? 'Hospital',
    types: data.types ?? [],
    tags: {},
    phone,
  });
  return {
    phone,
    website: data.websiteUri,
    address: data.formattedAddress,
    openNow: data.currentOpeningHours?.openNow,
    permanentlyClosed: data.businessStatus === 'CLOSED_PERMANENTLY',
    openingHours: data.regularOpeningHours?.weekdayDescriptions?.join(' · '),
    capabilities: temp.capabilities,
    evidence: temp.evidence,
    photo: photoInfo(data),
  };
}

function photoInfo(place: GooglePlace): Facility['photo'] {
  const name = place.photos?.[0]?.name;
  const url = name ? googlePhotoUrl(name) : undefined;
  if (!url) return undefined;
  return { url, attribution: 'Google Places photo', source: 'google' };
}

interface GoogleRoute {
  duration?: string;
  staticDuration?: string;
  distanceMeters?: number;
  polyline?: { encodedPolyline?: string };
  travelAdvisory?: { speedReadingIntervals?: GoogleSpeedInterval[] };
  legs?: Array<{ steps?: Parameters<typeof parseGoogleSteps>[0] }>;
}

export async function routeGoogleAlternatives(origin: LatLng, destination: LatLng): Promise<RouteResult[]> {
  if (!GOOGLE_MAPS_API_KEY) throw new Error('Google key not configured');
  const body = {
    origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
    destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
    travelMode: 'DRIVE',
    routingPreference: 'TRAFFIC_AWARE',
    computeAlternativeRoutes: true,
    languageCode: 'en',
    units: 'METRIC',
    polylineQuality: 'HIGH_QUALITY',
    routeModifiers: { avoidTolls: false, avoidHighways: false, avoidFerries: false },
  };
  const fieldMask = [
    'routes.duration',
    'routes.staticDuration',
    'routes.distanceMeters',
    'routes.polyline.encodedPolyline',
    'routes.travelAdvisory.speedReadingIntervals',
    'routes.legs.steps.distanceMeters',
    'routes.legs.steps.staticDuration',
    'routes.legs.steps.navigationInstruction',
    'routes.legs.steps.startLocation',
  ].join(',');
  const base = GOOGLE_PROXY_URL ? `${GOOGLE_PROXY_URL.replace(/\/$/, '')}/routes/v2:computeRoutes` : 'https://routes.googleapis.com/directions/v2:computeRoutes';
  const data = await fetchJson<{ routes?: GoogleRoute[] }>(
    base,
    { method: 'POST', headers: headers(fieldMask), body: JSON.stringify(body) },
    18000,
  );
  const parsed: RouteResult[] = [];
  for (const route of data.routes ?? []) {
    if (!route.polyline?.encodedPolyline) continue;
    const geometry = decodePolyline(route.polyline.encodedPolyline);
    const durationSec = Number((route.duration ?? '0s').replace('s', ''));
    const staticSec = Number((route.staticDuration ?? route.duration ?? '0s').replace('s', ''));
    const durationMin = Math.max(1, durationSec / 60);
    const staticDurationMin = Math.max(1, staticSec / 60);
    const trafficDelayMin = Math.max(0, durationMin - staticDurationMin);
    parsed.push({
      geometry,
      distanceKm: (route.distanceMeters ?? routeLengthKm(geometry) * 1000) / 1000,
      durationMin,
      staticDurationMin,
      trafficDelayMin,
      provider: 'google',
      trafficAware: true,
      modeled: false,
      steps: parseGoogleSteps(route.legs?.[0]?.steps ?? []),
      segments: segmentsFromGoogleIntervals(
        geometry,
        route.travelAdvisory?.speedReadingIntervals ?? [],
        staticDurationMin,
        durationMin,
      ),
    });
  }
  if (parsed.length === 0) throw new Error('Google Routes returned no route');
  return parsed.sort((a, b) => a.durationMin - b.durationMin);
}

export async function routeGoogle(origin: LatLng, destination: LatLng): Promise<RouteResult> {
  return (await routeGoogleAlternatives(origin, destination))[0];
}
