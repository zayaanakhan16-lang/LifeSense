import { describe, expect, it } from 'vitest';
import { estimateEtaMinutes, rankFacilities, scoreFacility, topRecommendation } from '../lib/ranking';
import { triage } from '../lib/triage';
import type { Capability, Facility } from '../types';

function facility(id: string, overrides: Partial<Facility> = {}): Facility {
  return {
    id,
    name: id,
    location: { lat: 0.01, lng: 0 },
    types: [],
    tags: {},
    capabilities: ['emergency'],
    evidence: 'OSM_DOCUMENTED',
    documentedEmergency: true,
    source: 'osm',
    ...overrides,
  };
}

describe('capability-first ranking', () => {
  const origin = { lat: 0, lng: 0 };
  const heart: Capability[] = ['cardiology', 'cath_lab', 'emergency', 'icu'];
  const facilities = [
    facility('Nearest General', {
      location: { lat: 0.009, lng: 0 },
      capabilities: ['emergency'],
      evidence: 'UNVERIFIED',
      documentedEmergency: false,
    }),
    facility('Cardiac Institute', {
      location: { lat: 0.07, lng: 0 },
      capabilities: heart,
      name: 'Cardiac Institute',
    }),
    facility('County Hospital', {
      location: { lat: 0.04, lng: 0 },
      capabilities: ['cardiology', 'emergency'],
      name: 'County Hospital',
    }),
    facility('Burn Centre', {
      location: { lat: 0.05, lng: 0 },
      capabilities: ['burns', 'emergency', 'icu'],
      name: 'Burn Centre',
    }),
  ];
  const etaByFacility = { 'Nearest General': 4, 'Cardiac Institute': 28, 'County Hospital': 14, 'Burn Centre': 18 };

  it('ranks a documented capable hospital above a closer unverified emergency room', () => {
    const ranked = rankFacilities(facilities, {
      condition: 'heart',
      origin,
      etaByFacility,
      now: new Date('2026-12-30T12:00:00'),
    });
    expect(ranked[0].id).toBe('Cardiac Institute');
    expect(ranked[0].rank).toBe('best');
    expect(ranked[1].rank).toBe('backup');
    expect(ranked[0].score.capability).toBe(1);
    expect(ranked.find((item) => item.id === 'Nearest General')?.rank).toBe('nearest');
  });

  it('warns when the nearest facility is missing the required capability', () => {
    const ranked = rankFacilities(facilities, { condition: 'heart', origin, etaByFacility });
    const nearest = ranked.find((item) => item.rank === 'nearest');
    expect(nearest?.id).toBe('Nearest General');
    expect(nearest?.warning).toBe('missing-capability');
  });

  it('never selects a missing-capability facility as best when a capable one exists', () => {
    const ranked = rankFacilities(facilities, { condition: 'burns', origin, etaByFacility });
    expect(ranked[0].id).toBe('Burn Centre');
    expect(ranked[0].rank).toBe('best');
    const nearestGeneral = ranked.find((item) => item.id === 'Nearest General');
    expect(nearestGeneral?.warning).toBe('missing-capability');
    expect(nearestGeneral?.rank).not.toBe('best');
    expect(ranked[0].id).not.toBe('Nearest General');
  });

  it('excludes permanently closed and currently closed facilities', () => {
    const closed = [
      ...facilities,
      facility('Closed Best', { capabilities: heart, openNow: false }),
      facility('Gone Forever', { capabilities: heart, permanentlyClosed: true }),
    ];
    const ranked = rankFacilities(closed, { condition: 'heart', origin, etaByFacility });
    expect(ranked.map((item) => item.id)).not.toContain('Closed Best');
    expect(ranked.map((item) => item.id)).not.toContain('Gone Forever');
  });

  it('is deterministic for identical inputs regardless of input order', () => {
    const first = rankFacilities(facilities, { condition: 'heart', origin, etaByFacility });
    const second = rankFacilities([...facilities].reverse(), { condition: 'heart', origin, etaByFacility });
    expect(first.map((item) => item.id)).toEqual(second.map((item) => item.id));
    expect(topRecommendation(first)?.id).toBe('Cardiac Institute');
  });

  it('gives the primary capability double weight in the score breakdown', () => {
    const result = triage('dialysis');
    const primaryOnly = scoreFacility(facility('D', { capabilities: ['dialysis'] }), result, 10, 5);
    const secondaryOnly = scoreFacility(facility('N', { capabilities: ['nephrology'] }), result, 10, 5);
    expect(primaryOnly.capability).toBeGreaterThan(secondaryOnly.capability);
    expect(primaryOnly.capability).toBeCloseTo(0.667, 2);
    expect(secondaryOnly.capability).toBeCloseTo(0.333, 2);
  });

  it('models congestion by time of day without claiming live traffic', () => {
    const offPeak = estimateEtaMinutes(10, 3);
    const rush = estimateEtaMinutes(10, 17);
    expect(rush).toBeGreaterThan(offPeak);
  });
});
