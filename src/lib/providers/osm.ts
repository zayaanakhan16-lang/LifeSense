import type { Facility, LatLng, PlaceResult } from '../../types';
import { deriveCapabilityEvidence } from '../evidence';
import { isValidLatLng } from '../geo';
import { fetchJson } from '../http';
import { NOMINATIM_URL, OVERPASS_MIRRORS } from '../config';

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements: OverpassElement[];
  remark?: string;
}

function overpassQuery(center: LatLng, radiusM: number): string {
  const around = `(around:${Math.round(radiusM)},${center.lat},${center.lng})`;
  return `[out:json][timeout:25];
(
  nwr["amenity"="hospital"]${around};
  nwr["healthcare"="hospital"]${around};
  nwr["amenity"="clinic"]["emergency"="yes"]${around};
  nwr["healthcare"="clinic"]["emergency"="yes"]${around};
  nwr["amenity"="doctors"]["emergency"="yes"]${around};
  nwr["emergency"="ambulance_station"]${around};
);
out center tags 80;`;
}

export interface OsmResult {
  facilities: Facility[];
  ambulances: Facility[];
  attribution: string;
}

export async function searchOsm(center: LatLng, radiusM: number): Promise<OsmResult> {
  const query = overpassQuery(center, radiusM);
  let lastError: unknown;
  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const data = await fetchJson<OverpassResponse>(mirror, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      }, 26000);
      return parseOverpass(data);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Overpass unavailable');
}

export function parseOverpass(data: OverpassResponse): OsmResult {
  const facilities: Facility[] = [];
  const ambulances: Facility[] = [];
  const seen = new Set<string>();
  for (const element of data.elements ?? []) {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    if (lat === undefined || lng === undefined || !isValidLatLng(lat, lng)) continue;
    const name = tags.name || tags['name:en'] || tags.operator || 'Unnamed facility';
    const id = `osm:${element.type}/${element.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    if (tags.emergency === 'ambulance_station' || tags.amenity === 'ambulance_station') {
      ambulances.push({
        id,
        name,
        location: { lat, lng },
        phone: tags.phone || tags['contact:phone'],
        address: addressFromTags(tags),
        types: ['ambulance_station'],
        tags,
        capabilities: [],
        evidence: tags.phone ? 'OSM_DOCUMENTED' : 'UNVERIFIED',
        documentedEmergency: false,
        openingHours: tags.opening_hours,
        source: 'osm',
        ambulance: true,
      });
      continue;
    }
    const evidence = deriveCapabilityEvidence({ source: 'osm', name, types: [], tags, phone: tags.phone });
    facilities.push({
      id,
      name,
      location: { lat, lng },
      phone: tags.phone || tags['contact:phone'],
      website: tags.website || tags['contact:website'],
      address: addressFromTags(tags),
      types: Object.entries(tags).slice(0, 12).map(([key, value]) => `${key}=${value}`),
      tags,
      capabilities: evidence.capabilities,
      evidence: evidence.evidence,
      documentedEmergency: evidence.documentedEmergency,
      openingHours: tags.opening_hours,
      source: 'osm',
    });
  }
  return { facilities, ambulances, attribution: 'OpenStreetMap contributors' };
}

function addressFromTags(tags: Record<string, string>): string | undefined {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'],
    tags['addr:city'],
    tags['addr:postcode'],
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : tags['addr:full'];
}

export async function searchNominatim(query: string, lang = 'en'): Promise<PlaceResult[]> {
  const url = new URL(`${NOMINATIM_URL}/search`);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '6');
  url.searchParams.set('addressdetails', '1');
  const data = await fetchJson<Array<{
    display_name: string;
    name?: string;
    lat: string;
    lon: string;
    address?: { country_code?: string; country?: string };
  }>>(url.toString(), { headers: { 'Accept-Language': lang } }, 12000);
  return data.map((item) => ({
    name: item.name || item.display_name.split(',')[0],
    label: item.display_name,
    location: { lat: Number(item.lat), lng: Number(item.lon) },
    countryCode: item.address?.country_code?.toUpperCase(),
    countryName: item.address?.country,
  })).filter((item) => isValidLatLng(item.location.lat, item.location.lng));
}

export async function reverseNominatim(location: LatLng, lang = 'en'): Promise<{ code?: string; name?: string; label?: string }> {
  const url = new URL(`${NOMINATIM_URL}/reverse`);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('lat', String(location.lat));
  url.searchParams.set('lon', String(location.lng));
  url.searchParams.set('zoom', '10');
  url.searchParams.set('addressdetails', '1');
  const data = await fetchJson<{
    display_name?: string;
    address?: { country_code?: string; country?: string };
  }>(url.toString(), { headers: { 'Accept-Language': lang } }, 12000);
  return {
    code: data.address?.country_code?.toUpperCase(),
    name: data.address?.country,
    label: data.display_name,
  };
}
