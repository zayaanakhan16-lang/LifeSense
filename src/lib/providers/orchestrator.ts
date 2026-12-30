import type { DataProvider, Facility, SearchOrigin } from '../../types';
import { sessionCostGuard } from '../costGuard';
import { hasGoogleKey } from '../config';
import { deriveCapabilityEvidence } from '../evidence';
import { haversineKm } from '../geo';
import { fetchGoogleDetails, searchNearbyGoogle } from './google';
import { searchOsm } from './osm';
import { getWeatherPenalty } from './weather';

export interface FacilitySearchResult {
  facilities: Facility[];
  ambulances: Facility[];
  provider: DataProvider;
  weatherPenalty: number;
  warnings: string[];
}

interface CacheEntry extends FacilitySearchResult {
  expires: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 8 * 60 * 1000;

function cacheKey(origin: SearchOrigin, radiusKm: number, provider: DataProvider): string {
  return `${provider}:${origin.lat.toFixed(3)}:${origin.lng.toFixed(3)}:${radiusKm}`;
}

export async function findFacilities(
  origin: SearchOrigin,
  radiusKm: number,
): Promise<FacilitySearchResult> {
  const googlePreferred = hasGoogleKey();
  const key = cacheKey(origin, radiusKm, googlePreferred ? 'google' : 'osm');
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit;

  if (!sessionCostGuard.spend('nearby')) {
    throw new Error('COST_GUARD_NEARBY');
  }

  const weatherPenalty = await getWeatherPenalty(origin);
  const warnings: string[] = [];
  let facilities: Facility[] = [];
  let ambulances: Facility[] = [];
  let provider: DataProvider = googlePreferred ? 'google' : 'osm';

  if (googlePreferred) {
    try {
      const nearby = await searchNearbyGoogle(origin, radiusKm * 1000);
      facilities = nearby.facilities.map((facility) => ({
        ...facility,
        distanceKm: haversineKm(origin, facility.location),
      }));
      await enrichGoogleDetails(facilities, 8);
    } catch {
      warnings.push('google-fallback');
      provider = 'osm';
    }
  }

  if (facilities.length === 0 || provider === 'osm') {
    try {
      const osm = await searchOsm(origin, radiusKm * 1000);
      facilities = osm.facilities;
      ambulances = osm.ambulances;
      provider = 'osm';
    } catch {
      warnings.push('osm-unavailable');
    }
  } else {
    try {
      const osmForAmbulance = await searchOsm(origin, radiusKm * 1000);
      ambulances = osmForAmbulance.ambulances;
    } catch {
      warnings.push('ambulance-unavailable');
    }
  }

  const decorated = facilities.map((facility) => ({
    ...facility,
    distanceKm: haversineKm(origin, facility.location),
  })).sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)).slice(0, 30);

  const decoratedAmbulances = ambulances.map((facility) => ({
    ...facility,
    distanceKm: haversineKm(origin, facility.location),
  })).sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)).slice(0, 10);

  const result: FacilitySearchResult = {
    facilities: decorated,
    ambulances: decoratedAmbulances,
    provider,
    weatherPenalty,
    warnings,
  };
  cache.set(key, { ...result, expires: Date.now() + CACHE_TTL });
  return result;
}

async function enrichGoogleDetails(facilities: Facility[], limit: number): Promise<void> {
  const targets = [...facilities]
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))
    .slice(0, limit);
  await Promise.allSettled(targets.map(async (facility) => {
    if (!sessionCostGuard.spend('details')) return;
    const details = await fetchGoogleDetails(facility.id);
    if (!details) return;
    Object.assign(facility, details);
    if (details.phone) {
      const evidence = deriveCapabilityEvidence({
        source: 'google',
        name: facility.name,
        types: facility.types,
        tags: facility.tags,
        phone: details.phone,
      });
      facility.evidence = details.evidence ?? evidence.evidence;
      facility.capabilities = [...new Set([...(details.capabilities ?? []), ...evidence.capabilities])];
    }
  }));
}

export function clearFacilityCache(): void {
  cache.clear();
}

export function cacheSize(): number {
  return cache.size;
}
