import { describe, expect, it } from 'vitest';
import {
  EMERGENCY_DATA,
  GLOBAL_FALLBACK,
  countryFromTimezone,
  dialHref,
  lookupEmergency,
  validEmergencyEntry,
} from '../lib/emergency';
import { CostGuard, DEFAULT_LIMITS, isGoogleBudgetWarning } from '../lib/costGuard';
import { extractNumbers, numericGuardrail, polishMemo } from '../lib/groq';

describe('dynamic country emergency numbers', () => {
  it('returns the documented primary numbers instead of a hardcoded default', () => {
    expect(lookupEmergency('PK').entry.general).toBe('1122');
    expect(lookupEmergency('pk').entry.ambulance).toBe('1122');
    expect(lookupEmergency('US').entry.general).toBe('911');
    expect(lookupEmergency('GB').entry.general).toBe('999');
    expect(lookupEmergency('IN').entry.general).toBe('112');
    expect(lookupEmergency('IN').entry.ambulance).toBe('108');
    expect(lookupEmergency('FR').entry.ambulance).toBe('15');
  });

  it('falls back honestly to the international number for unknown codes', () => {
    const result = lookupEmergency('ZZ');
    expect(result.fallback).toBe(true);
    expect(result.code).toBe('INT');
    expect(result.entry).toEqual(GLOBAL_FALLBACK);
  });

  it('maps time zones to countries and falls back to INT', () => {
    expect(countryFromTimezone('Asia/Karachi').code).toBe('PK');
    expect(countryFromTimezone('America/New_York').code).toBe('US');
    expect(countryFromTimezone('Europe/London').code).toBe('GB');
    expect(countryFromTimezone('UTC').code).toBe('INT');
    expect(countryFromTimezone('Not/AZone').code).toBe('INT');
  });

  it('builds tel links from dialable digits only', () => {
    expect(dialHref('+92 42 37501597')).toBe('tel:+924237501597');
    expect(dialHref('108/112')).toBe('tel:108');
    expect(dialHref('(999)')).toBe('tel:999');
  });

  it('ships at least 199 valid ISO entries with all four numbers', () => {
    const codes = Object.keys(EMERGENCY_DATA.countries);
    expect(codes.length).toBeGreaterThanOrEqual(199);
    expect(EMERGENCY_DATA.meta.count).toBe(codes.length);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z]{2}$/);
      const entry = EMERGENCY_DATA.countries[code];
      expect(entry.name.length).toBeGreaterThan(0);
      expect(validEmergencyEntry(entry)).toBe(true);
    }
  });
});

describe('cost guard', () => {
  it('caps spend per kind and never exceeds the limit', () => {
    const guard = new CostGuard({ ...DEFAULT_LIMITS, nearby: 2 });
    expect(guard.spend('nearby')).toBe(true);
    expect(guard.spend('nearby')).toBe(true);
    expect(guard.spend('nearby')).toBe(false);
    expect(guard.usedFor('nearby')).toBe(2);
    expect(guard.alert('nearby').level).toBe('blocked');
  });

  it('warns at 80%, refunds, resets and reports ratios', () => {
    const guard = new CostGuard({ ...DEFAULT_LIMITS, route: 10 });
    for (let i = 0; i < 8; i += 1) guard.spend('route');
    expect(guard.alert('route').level).toBe('warning');
    expect(guard.snapshot().route.ratio).toBeCloseTo(0.8);
    guard.refund('route');
    expect(guard.usedFor('route')).toBe(7);
    expect(isGoogleBudgetWarning(guard)).toBe(false);
    guard.reset();
    expect(guard.usedFor('route')).toBe(0);
  });
});

describe('Groq numeric guardrail', () => {
  it('extracts and compares all numeric tokens', () => {
    expect(extractNumbers('ETA 12 min, 3.4 km, score 0.82')).toEqual(['12', '3.4', '0.82']);
    expect(extractNumbers('1,5 km')).toEqual(['1.5']);
    expect(numericGuardrail('ETA 12 min over 3.4 km', 'Estimated 12 min over 3.4 km')).toBe(true);
    expect(numericGuardrail('ETA 12 min over 3.4 km', 'ETA 12 min over 3.5 km')).toBe(false);
    expect(numericGuardrail('ETA 12 min', 'ETA 12 min, call 1122')).toBe(false);
    expect(numericGuardrail('ETA 12 min', 'ETA min')).toBe(false);
  });

  it('returns the deterministic memo when no key is configured', async () => {
    const original = 'Kazi Hospital matches 1 of 1 required capabilities.';
    await expect(polishMemo(original)).resolves.toBe(original);
  });

  it('accepts a rewrite only when every number is preserved', async () => {
    const original = 'Estimated 1 min over 0.8 km. Capability score 1.00.';
    const sameNumbers = (async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'Estimated 1 min over 0.8 km. Capability score 1.00.' } }] }),
    })) as unknown as typeof fetch;
    const changedNumbers = (async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'Estimated 2 min over 0.8 km. Capability score 1.00.' } }] }),
    })) as unknown as typeof fetch;
    await expect(polishMemo(original, { apiKey: 'test', fetcher: sameNumbers })).resolves.toContain('0.8 km');
    await expect(polishMemo(original, { apiKey: 'test', fetcher: changedNumbers })).resolves.toBe(original);
  });
});

describe('no hardcoded Pakistani emergency number in UI source', () => {
  it('keeps the emergency number only inside the bundled dataset', () => {
    const sources = import.meta.glob('../**/*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const forbidden = '1122';
    const offenders = Object.entries(sources)
      .filter(([path]) => !path.includes('/test/'))
      .filter(([, source]) => source.includes(forbidden))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
