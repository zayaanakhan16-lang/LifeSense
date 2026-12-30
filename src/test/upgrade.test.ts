import { describe, expect, it, vi } from 'vitest';
import type { Facility, RankedFacility } from '../types';
import { assessHazard, RAIN_RISK_MM } from '../lib/hazard';
import { modelTrafficSegments, segmentsFromGoogleIntervals, trafficFeatureCollection } from '../lib/traffic';
import { interpretSymptomsRules, validateSymptomPayload } from '../lib/symptom';
import { applyHospitalReasoning, resolveGroqModel, validateHospitalReasoning, validateRouteReasoning } from '../lib/ai';
import { buildSosSummary, createSosReport, decodeSos, encodeSos, transitionSos, updateSosStatus, validateSosReport } from '../lib/sos';
import { computeCoverage } from '../lib/coverage';
import { distinctiveTokens, photoFallback, titleMatchesFacility } from '../lib/photos';
import { maneuverPhrase } from '../lib/voice';
import { interpolate } from '../i18n';
import en from '../i18n/en';
import { routeOptionsFromRoutes } from '../lib/traffic';
import { lookupEmergency } from '../lib/emergency';

const t = (key: keyof typeof en, vars?: Record<string, string | number>) => interpolate(en[key], vars);

function facility(id: string, lat: number, lng: number, capabilities: Facility['capabilities'] = ['emergency']): Facility {
  return {
    id,
    name: `Facility ${id}`,
    location: { lat, lng },
    types: ['hospital'],
    tags: { emergency: 'yes' },
    capabilities,
    evidence: 'OSM_DOCUMENTED',
    documentedEmergency: true,
    source: 'osm',
    distanceKm: 1,
  };
}

function ranked(id: string, distanceKm: number, capabilities: Facility['capabilities'] = ['emergency']): RankedFacility {
  return {
    ...facility(id, 31.5 + distanceKm / 100, 74.3 + distanceKm / 100, capabilities),
    rank: 'other',
    score: { capability: 1, speed: 1, proximity: 1, openBonus: 0, total: 3 },
    etaMin: distanceKm * 2,
    rankMemo: 'memo',
    distanceKm,
  };
}

describe('hazard honesty', () => {
  it('marks rain proxy risk as risk, not a Sentinel extent', () => {
    const result = assessHazard({ rainMm: RAIN_RISK_MM + 3, rainAvailable: true });
    expect(result.status).toBe('risk');
    expect(result.floodProxy).toBe(true);
    expect(result.detail).toMatch(/rain-flood proxy/i);
  });

  it('never certifies a hazard when Sentinel and rain are unavailable', () => {
    const result = assessHazard({ rainAvailable: false });
    expect(result.status).toBe('unavailable');
    expect(result.detail).toMatch(/No hazard can be certified/i);
  });

  it('clear requires a recent Sentinel scene and a low rain proxy', () => {
    const clear = assessHazard({
      rainAvailable: true,
      rainMm: 1,
      sentinel1: { id: 'S1A_TEST', collection: 'sentinel-1-grd', datetime: '2026-01-02T00:00:00Z' },
    });
    expect(clear.status).toBe('clear');
    expect(clear.detail).toMatch(/not a flood guarantee/i);
  });
});

describe('traffic segments', () => {
  const geometry = Array.from({ length: 12 }, (_, index) => ({ lat: 31.5 + index / 1000, lng: 74.3 + index / 1000 }));

  it('models free/slow/heavy levels without claiming live traffic', () => {
    const segments = modelTrafficSegments(geometry, 8, 1);
    expect(segments.length).toBeGreaterThan(2);
    expect(segments.every((segment) => segment.modeled)).toBe(true);
    expect(new Set(segments.map((segment) => segment.level)).size).toBeGreaterThan(1);
  });

  it('parses Google speed intervals into non-modeled segments', () => {
    const segments = segmentsFromGoogleIntervals(geometry, [
      { startPolylinePointIndex: 0, endPolylinePointIndex: 5, speed: 'NORMAL' },
      { startPolylinePointIndex: 5, endPolylinePointIndex: 11, speed: 'TRAFFIC_JAM' },
    ], 10, 16);
    expect(segments).toHaveLength(2);
    expect(segments[1].level).toBe('heavy');
    expect(segments[0].modeled).toBe(false);
    const features = trafficFeatureCollection({ ...routeOptionsFromRoutes([{ geometry, distanceKm: 2, durationMin: 16, provider: 'google', trafficAware: true, modeled: false, steps: [], segments }])[0].route });
    expect(features.features).toHaveLength(2);
  });
});

describe('symptom parsing', () => {
  it('maps multilingual chest pain and keeps deterministic capabilities', () => {
    expect(interpretSymptomsRules('crushing chest pain', 'en').conditions[0].chipId).toBe('heart');
    expect(interpretSymptomsRules('دل میں درد', 'ur').conditions[0].chipId).toBe('heart');
    expect(interpretSymptomsRules('सीने में दर्द', 'hi').conditions[0].chipId).toBe('heart');
    expect(interpretSymptomsRules('dolor de pecho', 'es').conditions[0].chipId).toBe('heart');
  });

  it('rejects AI capability invention and bad confidence', () => {
    const payload = validateSymptomPayload({
      conditions: [{ chipId: 'heart', confidence: 0.9 }],
      requiredCapabilities: ['made_up_capability'],
      urgency: 'moderate',
      redFlags: [],
      languageDetected: 'en',
    });
    expect(payload?.requiredCapabilities).toEqual(expect.arrayContaining(['cardiology', 'cath_lab', 'emergency']));
    expect(payload?.requiredCapabilities).not.toContain('made_up_capability');
    expect(validateSymptomPayload({ conditions: [{ chipId: 'heart', confidence: 42 }] })).toBeNull();
  });
});

describe('AI guardrails', () => {
  it('rejects unknown hospital IDs, changed nearest, and numeric reasons', () => {
    const list = [ranked('a', 1, ['emergency', 'cardiology', 'cath_lab']), ranked('b', 2), ranked('c', 4)];
    expect(validateHospitalReasoning({ bestId: 'unknown', nearestId: 'a', reasons: {} }, list, 'heart')).toBeNull();
    expect(validateHospitalReasoning({ bestId: 'a', nearestId: 'b', reasons: {} }, list, 'heart')).toBeNull();
    expect(validateHospitalReasoning({ bestId: 'a', nearestId: 'a', reasons: { a: 'ETA 12 min is faster' } }, list, 'heart')).toBeNull();
    expect(validateHospitalReasoning({ bestId: 'a', nearestId: 'a', reasons: { a: 'Cardiology documented' } }, list, 'heart')?.bestId).toBe('a');
  });

  it('applies only validated IDs and labels the nearest deterministically', () => {
    const list = [ranked('a', 2), ranked('b', 1), ranked('c', 4)];
    const reasoning = validateHospitalReasoning({
      bestId: 'a', backupId: 'c', nearestId: 'b', reasons: { a: 'Emergency documented' }, routeRecommendation: 'fastest', cautions: [],
    }, list, 'general');
    expect(reasoning).not.toBeNull();
    const applied = applyHospitalReasoning(list, reasoning!);
    expect(applied[0].id).toBe('a');
    expect(applied[0].rank).toBe('best');
    expect(applied.find((item) => item.id === 'b')?.rank).toBe('nearest');
  });

  it('resolves a model from /models and rejects unknown route options', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      data: [{ id: 'openai/gpt-oss-20b', active: true }, { id: 'llama-3.3-70b-versatile', active: true }],
    }), { status: 200 }));
    const model = await resolveGroqModel('test-key-adaptive', fetcher as unknown as typeof fetch, ['missing-model', 'openai/gpt-oss-20b']);
    expect(model).toBe('openai/gpt-oss-20b');
    expect(validateRouteReasoning({ recommended: 'flood-safe', reason: 'Avoids water' }, [{ id: 'fastest', label: 'Fastest', route: { geometry: [], distanceKm: 1, durationMin: 1, provider: 'osrm', trafficAware: false, modeled: true, steps: [] } }])).toBeNull();
  });
});

describe('SOS queue and summary', () => {
  const report = createSosReport({
    condition: 'heart', symptoms: 'Chest pain', address: 'Test address', location: { lat: 31.5, lng: 74.3 },
    emergencyNumber: lookupEmergency('PK').entry.general, bestHospitalName: 'Real Hospital', bestHospitalPhone: '123',
    bestHospitalEvidence: 'OSM_DOCUMENTED', etaMin: 9, distanceKm: 4, etaSource: 'osrm',
  }, new Date('2026-01-02T00:00:00Z'));

  it('creates, transitions and updates status', () => {
    expect(report.requiredCapabilities).toContain('cardiology');
    expect(transitionSos(report, 'acknowledged').status).toBe('acknowledged');
    expect(updateSosStatus([report], report.id, 'resolved')[0].status).toBe('resolved');
  });

  it('round-trips a share code and summary with honest labels', () => {
    const decoded = decodeSos(encodeSos(report));
    expect(decoded?.address).toBe('Test address');
    expect(decoded?.etaSource).toBe('osrm');
    const summary = buildSosSummary(report);
    expect(summary).toMatch(/OSRM modeled/);
    expect(summary).toMatch(/verified by phone call/i);
    expect(validateSosReport({})).toBeNull();
  });
});

describe('coverage and photo evidence', () => {
  it('computes deterministic area coverage without fake population weighting', () => {
    const summary = computeCoverage([facility('near', 31.5, 74.3)], { lat: 31.5, lng: 74.3 }, 10, 2);
    expect(summary.populationWeighted).toBe(false);
    expect(summary.percentAreaCovered).toBe(100);
    expect(summary.method).toBe('area-grid-modeled');
  });

  it('rejects generic Wikimedia titles and labels missing photos', () => {
    expect(titleMatchesFacility('Hospital', 'Kazi Hospital')).toBe(false);
    expect(titleMatchesFacility('Kazi Hospital', 'Kazi Hospital')).toBe(true);
    expect(distinctiveTokens('General Hospital')).toEqual([]);
    expect(photoFallback(facility('x', 1, 1)).source).toBe('none');
  });

  it('builds localized voice phrases with distance and road', () => {
    const phrase = maneuverPhrase({ instruction: 'Turn right', maneuver: 'right', road: 'Test Road', distanceM: 300, durationS: 20, location: { lat: 1, lng: 1 }, cumulativeM: 100 }, 300, 'km', t);
    expect(phrase).toContain('300 m');
    expect(phrase).toContain('Test Road');
    expect(phrase.toLowerCase()).toContain('right');
  });
});
