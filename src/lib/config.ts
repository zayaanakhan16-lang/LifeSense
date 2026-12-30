function env(name: string): string {
  const value = import.meta.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

export const GOOGLE_MAPS_API_KEY = env('VITE_GOOGLE_MAPS_API_KEY');
export const GOOGLE_PROXY_URL = env('VITE_GOOGLE_PROXY_URL');
export const GROQ_API_KEY = env('VITE_GROQ_API_KEY');

export function hasGoogleKey(): boolean {
  return GOOGLE_MAPS_API_KEY.length > 0;
}

export function googleEndpoint(path: string): string {
  return GOOGLE_PROXY_URL ? `${GOOGLE_PROXY_URL.replace(/\/$/, '')}${path}` : `https://places.googleapis.com${path}`;
}

export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';
export const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
export const OSRM_URL = 'https://router.project-osrm.org';
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
