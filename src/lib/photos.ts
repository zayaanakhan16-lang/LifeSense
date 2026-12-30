import type { Facility, LatLng, PhotoInfo } from '../types';
import { fetchJson } from './http';
import { GOOGLE_MAPS_API_KEY } from './config';

const WIKI_API = 'https://en.wikipedia.org/w/api.php';

interface WikiPage {
  pageid?: number;
  title?: string;
  thumbnail?: { source?: string };
  coordinates?: Array<{ lat?: number; lon?: number }>;
}

interface WikiResponse {
  query?: { pages?: Record<string, WikiPage> };
}

interface PhotoCacheEntry {
  value: PhotoInfo | null;
  expires: number;
}

const cache = new Map<string, PhotoCacheEntry>();

const GENERIC = new Set([
  'hospital', 'hospitals', 'clinic', 'clinics', 'medical', 'centre', 'center', 'health',
  'healthcare', 'trust', 'institute', 'college', 'university', 'general', 'city', 'civil',
  'district', 'national', 'memorial', 'the', 'and', 'of', 'private', 'public',
]);

export function googlePhotoUrl(photoName: string, maxWidthPx = 480): string | undefined {
  if (!GOOGLE_MAPS_API_KEY || !photoName) return undefined;
  const path = photoName.split('/').map(encodeURIComponent).join('/');
  return `https://places.googleapis.com/v1/${path}/media?maxWidthPx=${maxWidthPx}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
}

export function distinctiveTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !GENERIC.has(token));
}

export function titleMatchesFacility(title: string, facilityName: string): boolean {
  const normalized = title.toLowerCase();
  const tokens = distinctiveTokens(facilityName);
  if (tokens.length === 0) return false;
  return tokens.some((token) => normalized.includes(token));
}

function wikiPhoto(page: WikiPage, facilityName: string, location: LatLng): PhotoInfo | null {
  const source = page.thumbnail?.source;
  if (!source || !page.title || !titleMatchesFacility(page.title, facilityName)) return null;
  const coords = page.coordinates?.[0];
  if (coords?.lat !== undefined && coords?.lon !== undefined) {
    const dLat = Math.abs(coords.lat - location.lat);
    const dLng = Math.abs(coords.lon - location.lng);
    if (dLat > 0.08 || dLng > 0.08) return null;
  }
  return {
    url: source.replace(/\/\d+px-/, '/480px-'),
    attribution: `Wikimedia Commons · Wikipedia: ${page.title}`,
    source: 'wikimedia',
    pageUrl: page.pageid ? `https://en.wikipedia.org/?curid=${page.pageid}` : undefined,
  };
}

export async function lookupWikimediaPhoto(name: string, location: LatLng): Promise<PhotoInfo | null> {
  const key = `${name.toLowerCase()}:${location.lat.toFixed(3)},${location.lng.toFixed(3)}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.value;

  try {
    const searchUrl = new URL(WIKI_API);
    searchUrl.searchParams.set('action', 'query');
    searchUrl.searchParams.set('format', 'json');
    searchUrl.searchParams.set('origin', '*');
    searchUrl.searchParams.set('generator', 'search');
    searchUrl.searchParams.set('gsrsearch', `${name} hospital`);
    searchUrl.searchParams.set('gsrlimit', '6');
    searchUrl.searchParams.set('prop', 'pageimages|coordinates');
    searchUrl.searchParams.set('piprop', 'thumbnail');
    searchUrl.searchParams.set('pithumbsize', '480');
    const search = await fetchJson<WikiResponse>(searchUrl.toString(), {}, 7000);
    const pages = Object.values(search.query?.pages ?? {});
    for (const page of pages) {
      const photo = wikiPhoto(page, name, location);
      if (photo) {
        cache.set(key, { value: photo, expires: Date.now() + 6 * 60 * 60 * 1000 });
        return photo;
      }
    }

    const nearUrl = new URL(WIKI_API);
    nearUrl.searchParams.set('action', 'query');
    nearUrl.searchParams.set('format', 'json');
    nearUrl.searchParams.set('origin', '*');
    nearUrl.searchParams.set('generator', 'geosearch');
    nearUrl.searchParams.set('ggscoord', `${location.lat}|${location.lng}`);
    nearUrl.searchParams.set('ggsradius', '700');
    nearUrl.searchParams.set('ggslimit', '10');
    nearUrl.searchParams.set('prop', 'pageimages|coordinates');
    nearUrl.searchParams.set('piprop', 'thumbnail');
    nearUrl.searchParams.set('pithumbsize', '480');
    const near = await fetchJson<WikiResponse>(nearUrl.toString(), {}, 7000);
    for (const page of Object.values(near.query?.pages ?? {})) {
      const photo = wikiPhoto(page, name, location);
      if (photo) {
        cache.set(key, { value: photo, expires: Date.now() + 6 * 60 * 60 * 1000 });
        return photo;
      }
    }
  } catch {
    // No image is better than a wrong image.
  }
  cache.set(key, { value: null, expires: Date.now() + 30 * 60 * 1000 });
  return null;
}

export async function resolveFacilityPhoto(facility: Facility): Promise<PhotoInfo | null> {
  if (facility.photo) return facility.photo;
  if (facility.source === 'google') return null;
  return lookupWikimediaPhoto(facility.name, facility.location);
}

export function photoFallback(facility: Facility): PhotoInfo {
  const category = facility.capabilities[0] ?? (facility.ambulance ? 'emergency' : 'general');
  return {
    url: '',
    attribution: 'Photo unavailable',
    source: 'none',
    pageUrl: `#${category}`,
  };
}
