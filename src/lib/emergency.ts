import raw from '../data/emergency-numbers.json';
import type { CountryEmergency } from '../types';

export interface EmergencyDataset {
  meta: { title: string; updated: string; source: string; note: string; count: number };
  countries: Record<string, CountryEmergency>;
}

export const EMERGENCY_DATA = raw as EmergencyDataset;

export const GLOBAL_FALLBACK: CountryEmergency = {
  name: 'International',
  general: '112',
  ambulance: '112',
  police: '112',
  fire: '112',
};

export function lookupEmergency(countryCode: string | undefined | null): { code: string; entry: CountryEmergency; fallback: boolean } {
  const code = (countryCode ?? '').toUpperCase();
  const entry = EMERGENCY_DATA.countries[code];
  if (entry) return { code, entry, fallback: false };
  return { code: 'INT', entry: GLOBAL_FALLBACK, fallback: true };
}

export function dialHref(number: string): string {
  const first = number.split('/')[0] ?? number;
  return `tel:${first.replace(/[^\d+]/g, '')}`;
}

export function primaryEmergencyNumber(countryCode: string | undefined | null): string {
  return lookupEmergency(countryCode).entry.general;
}

export function ambulanceNumber(countryCode: string | undefined | null): string {
  return lookupEmergency(countryCode).entry.ambulance;
}

export function countryName(countryCode: string | undefined | null): string {
  return lookupEmergency(countryCode).entry.name;
}

export function validEmergencyEntry(entry: CountryEmergency): boolean {
  return ['general', 'ambulance', 'police', 'fire'].every((key) => {
    const value = entry[key as keyof CountryEmergency];
    return typeof value === 'string' && /^\d+$/.test(value) && value.length > 0;
  });
}

const TIMEZONE_COUNTRY: Record<string, string> = {
  'Asia/Karachi': 'PK', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dhaka': 'BD',
  'Asia/Kathmandu': 'NP', 'Asia/Colombo': 'LK', 'Asia/Kabul': 'AF', 'Asia/Tehran': 'IR',
  'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW',
  'Asia/Muscat': 'OM', 'Asia/Bahrain': 'BH', 'Asia/Jerusalem': 'IL', 'Asia/Amman': 'JO',
  'Asia/Beirut': 'LB', 'Asia/Baghdad': 'IQ', 'Asia/Damascus': 'SY', 'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID', 'Asia/Manila': 'PH', 'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN', 'Asia/Yangon': 'MM', 'Asia/Phnom_Penh': 'KH', 'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Taipei': 'TW',
  'Asia/Almaty': 'KZ', 'Asia/Tashkent': 'UZ', 'Asia/Baku': 'AZ', 'Asia/Tbilisi': 'GE',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE',
  'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Lisbon': 'PT', 'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT', 'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI', 'Europe/Warsaw': 'PL',
  'Europe/Prague': 'CZ', 'Europe/Budapest': 'HU', 'Europe/Bucharest': 'RO', 'Europe/Athens': 'GR',
  'Europe/Istanbul': 'TR', 'Europe/Moscow': 'RU', 'Europe/Kyiv': 'UA', 'Europe/Kiev': 'UA',
  'Africa/Cairo': 'EG', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Africa/Johannesburg': 'ZA',
  'Africa/Casablanca': 'MA', 'Africa/Algiers': 'DZ', 'Africa/Tunis': 'TN', 'Africa/Accra': 'GH',
  'Africa/Addis_Ababa': 'ET', 'Africa/Khartoum': 'SD', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US',
  'America/Phoenix': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Toronto': 'CA',
  'America/Vancouver': 'CA', 'America/Mexico_City': 'MX', 'America/Sao_Paulo': 'BR',
  'America/Argentina/Buenos_Aires': 'AR', 'America/Bogota': 'CO', 'America/Lima': 'PE',
  'America/Santiago': 'CL', 'America/Caracas': 'VE', 'America/Guayaquil': 'EC', 'America/La_Paz': 'BO',
  'America/Asuncion': 'PY', 'America/Montevideo': 'UY', 'America/Panama': 'PA', 'America/Costa_Rica': 'CR',
  'America/Havana': 'CU', 'America/Jamaica': 'JM', 'America/Port-au-Prince': 'HT',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU', 'Australia/Adelaide': 'AU', 'Pacific/Auckland': 'NZ', 'Pacific/Fiji': 'FJ',
};

export function countryFromTimezone(timezone?: string): { code: string; name: string } {
  const zone = timezone ?? (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; }
  })();
  const code = zone ? TIMEZONE_COUNTRY[zone] : undefined;
  if (code && EMERGENCY_DATA.countries[code]) {
    return { code, name: EMERGENCY_DATA.countries[code].name };
  }
  return { code: 'INT', name: GLOBAL_FALLBACK.name };
}
