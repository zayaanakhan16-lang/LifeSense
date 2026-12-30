import type { CountryEmergency, RankedFacility, SearchOrigin } from '../types';

export interface SharePayload {
  origin: SearchOrigin;
  conditionLabel: string;
  best?: RankedFacility;
  emergency: CountryEmergency;
}

export function buildShareText(payload: SharePayload): string {
  const lines = [
    'LifeSense emergency summary',
    `Situation: ${payload.conditionLabel}`,
    `Location: ${payload.origin.label} (${payload.origin.lat.toFixed(4)}, ${payload.origin.lng.toFixed(4)})`,
    `Emergency number: ${payload.emergency.name} ${payload.emergency.general}`,
  ];
  if (payload.best) {
    lines.push(
      `Best match: ${payload.best.name}`,
      `Estimate: ${Math.round(payload.best.etaMin)} min, ${payload.best.distanceKm?.toFixed(1)} km`,
      `Evidence: ${payload.best.evidence.replaceAll('_', ' ').toLowerCase()}`,
      `Phone: ${payload.best.phone ?? 'not published - call emergency'}`,
      `Maps pin: https://www.google.com/maps/search/?api=1&query=${payload.best.location.lat},${payload.best.location.lng}`,
    );
  }
  lines.push('Public-data navigator. Capability must be verified by call. Not a diagnosis.');
  return lines.join('\n');
}

export async function copyShareText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export async function shareOrCopy(text: string, title = 'LifeSense'): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // Fall through to clipboard.
    }
  }
  return (await copyShareText(text)) ? 'copied' : 'failed';
}
