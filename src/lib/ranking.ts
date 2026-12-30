import { missingCapabilities, triage, type TriageResult } from './triage';
import { haversineKm } from './geo';
import type { ConditionId, Facility, RankedFacility, ScoreBreakdown } from '../types';

export const ETA_HORIZON_MIN = 60;
export const PROXIMITY_HORIZON_KM = 30;

export interface RankingOptions {
  condition: ConditionId;
  origin: { lat: number; lng: number };
  etaByFacility?: Record<string, number>;
  now?: Date;
  weatherPenalty?: number;
}

export function congestionFactor(hour: number): number {
  if (hour >= 7 && hour < 10) return 1.35;
  if (hour >= 16 && hour < 20) return 1.45;
  if (hour >= 22 || hour < 5) return 0.8;
  return 1.1;
}

export function estimateEtaMinutes(distanceKm: number, hour: number, weatherPenalty = 1): number {
  const baseSpeed = 32;
  return Math.max(2, (distanceKm / baseSpeed) * 60 * congestionFactor(hour) * weatherPenalty);
}

export function scoreFacility(
  facility: Facility,
  result: TriageResult,
  etaMin: number,
  distanceKm: number,
): ScoreBreakdown {
  const own = new Set(facility.capabilities);
  const primaryHit = own.has(result.primary) ? 2 : 0;
  const secondaryHits = result.secondary.filter((capability) => own.has(capability)).length;
  const maxScore = 2 + result.secondary.length;
  const capability = maxScore === 0 ? 0 : (primaryHit + secondaryHits) / maxScore;
  const speed = Math.max(0, 1 - etaMin / ETA_HORIZON_MIN);
  const proximity = Math.max(0, 1 - distanceKm / PROXIMITY_HORIZON_KM);
  const openBonus = facility.openNow === true ? 0.05 : 0;
  const total = Math.min(1, 0.5 * capability + 0.3 * speed + 0.2 * proximity + openBonus);
  return {
    capability: round(capability),
    speed: round(speed),
    proximity: round(proximity),
    openBonus,
    total: round(total),
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function rankFacilities(facilities: Facility[], options: RankingOptions): RankedFacility[] {
  const result = triage(options.condition);
  const now = options.now ?? new Date();
  const hour = now.getHours();
  const weatherPenalty = options.weatherPenalty ?? 1;

  const eligible = facilities.filter((facility) => !facility.permanentlyClosed && facility.openNow !== false);

  const scored: RankedFacility[] = eligible.map((facility) => {
    const distanceKm = facility.distanceKm ?? haversineKm(options.origin, facility.location);
    const etaMin = options.etaByFacility?.[facility.id]
      ?? estimateEtaMinutes(distanceKm, hour, weatherPenalty);
    const score = scoreFacility({ ...facility, distanceKm }, result, etaMin, distanceKm);
    const missing = missingCapabilities(facility.capabilities, result);
    return {
      ...facility,
      distanceKm,
      etaMin,
      score,
      rank: 'other' as const,
      warning: missing.length > 0 ? ('missing-capability' as const) : undefined,
      rankMemo: buildRankMemo(facility, result, score, etaMin, distanceKm),
    };
  });

  scored.sort(compareRanked);
  if (scored.length === 0) return [];

  scored[0].rank = 'best';
  if (scored[1]) scored[1].rank = 'backup';

  const nearest = [...scored].sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0))[0];
  if (nearest && nearest.rank === 'other') nearest.rank = 'nearest';

  const ordered: RankedFacility[] = [];
  if (scored[0]) ordered.push(scored[0]);
  if (scored[1]) ordered.push(scored[1]);
  if (nearest && !ordered.includes(nearest)) ordered.push(nearest);
  for (const facility of scored) {
    if (!ordered.includes(facility)) ordered.push(facility);
  }
  return ordered;
}

function compareRanked(a: RankedFacility, b: RankedFacility): number {
  if (b.score.total !== a.score.total) return b.score.total - a.score.total;
  if (a.etaMin !== b.etaMin) return a.etaMin - b.etaMin;
  if ((a.distanceKm ?? 0) !== (b.distanceKm ?? 0)) return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
  return a.name.localeCompare(b.name);
}

export function buildRankMemo(
  facility: Facility,
  result: TriageResult,
  score: ScoreBreakdown,
  etaMin: number,
  distanceKm: number,
): string {
  const matched = result.required.filter((capability) => facility.capabilities.includes(capability));
  const missing = result.required.filter((capability) => !facility.capabilities.includes(capability));
  const evidence = facility.evidence.replaceAll('_', ' ').toLowerCase();
  return [
    `${facility.name} matches ${matched.length} of ${result.required.length} required capabilities for ${result.condition}.`,
    `Primary capability ${result.primary} is ${matched.includes(result.primary) ? 'documented' : 'not documented'}.`,
    `Estimated ${Math.round(etaMin)} min over ${distanceKm.toFixed(1)} km.`,
    `Capability score ${score.capability.toFixed(2)}, speed score ${score.speed.toFixed(2)}, proximity score ${score.proximity.toFixed(2)}.`,
    `Evidence: ${evidence}.`,
    missing.length ? `Missing: ${missing.join(', ')}. Verify by call.` : 'All listed capabilities are documented or inferred; verify by call.',
  ].join(' ');
}

export function topRecommendation(ranked: RankedFacility[]): RankedFacility | undefined {
  return ranked.find((facility) => facility.rank === 'best') ?? ranked[0];
}
