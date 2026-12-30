import type { LatLng } from '../../types';
import { fetchJson } from '../http';
import { OPEN_METEO_URL } from '../config';

interface WeatherCacheEntry {
  value: number;
  expires: number;
}

let cache: WeatherCacheEntry | null = null;

export function penaltyForPrecipitation(mm: number): number {
  if (mm <= 0) return 1;
  if (mm < 1) return 1.08;
  if (mm < 4) return 1.15;
  return 1.3;
}

export async function getWeatherPenalty(location: LatLng): Promise<number> {
  if (cache && cache.expires > Date.now()) return cache.value;
  try {
    const url = new URL(OPEN_METEO_URL);
    url.searchParams.set('latitude', String(location.lat));
    url.searchParams.set('longitude', String(location.lng));
    url.searchParams.set('current', 'precipitation,rain,weather_code');
    url.searchParams.set('timezone', 'auto');
    const data = await fetchJson<{
      current?: { precipitation?: number; rain?: number; weather_code?: number };
    }>(url.toString(), {}, 8000);
    const precipitation = Math.max(data.current?.precipitation ?? 0, data.current?.rain ?? 0);
    const value = penaltyForPrecipitation(precipitation);
    cache = { value, expires: Date.now() + 10 * 60 * 1000 };
    return value;
  } catch {
    return 1;
  }
}
