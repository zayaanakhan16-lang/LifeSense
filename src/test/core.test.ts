import { describe, expect, it } from 'vitest';
import { CONDITION_ORDER, CONDITION_RULES } from '../data/conditions';
import { capabilityMatchScore, maxCapabilityScore, missingCapabilities, triage } from '../lib/triage';
import {
  capabilitiesFromGoogleTypes,
  capabilitiesFromOsmTags,
  conditionKeywordCapabilities,
  deriveCapabilityEvidence,
  evidenceRank,
  inferredCapabilitiesFromName,
} from '../lib/evidence';
import type { ConditionId } from '../types';

const EXPECTED: Record<ConditionId, string[]> = {
  heart: ['cardiology', 'cath_lab', 'emergency', 'icu'],
  stroke: ['stroke_unit', 'neurology', 'emergency'],
  trauma: ['trauma', 'surgery', 'orthopaedics', 'emergency', 'blood_bank'],
  burns: ['burns', 'emergency', 'icu'],
  maternity: ['obstetrics', 'gynaecology', 'maternity', 'emergency'],
  child: ['paediatrics', 'emergency', 'icu'],
  snakebite: ['emergency', 'icu'],
  breathing: ['pulmonology', 'emergency', 'icu'],
  poisoning: ['emergency', 'icu'],
  dialysis: ['dialysis', 'nephrology'],
  bleeding: ['surgery', 'emergency', 'blood_bank'],
  general: ['emergency'],
};

describe('deterministic triage', () => {
  it('maps every condition to the documented capability requirements', () => {
    expect(CONDITION_ORDER).toHaveLength(12);
    for (const condition of CONDITION_ORDER) {
      expect(triage(condition).required).toEqual(EXPECTED[condition]);
    }
  });

  it('keeps the primary capability inside the required list for every rule', () => {
    for (const condition of CONDITION_ORDER) {
      const result = triage(condition);
      expect(result.required).toContain(result.primary);
      expect(result.secondary).toEqual(result.required.filter((capability) => capability !== result.primary));
      expect(CONDITION_RULES[condition].id).toBe(condition);
    }
  });

  it('weights the primary capability twice when scoring a match', () => {
    const heart = triage('heart');
    expect(maxCapabilityScore(heart)).toBe(5);
    expect(capabilityMatchScore(['cardiology'], heart)).toBe(2);
    expect(capabilityMatchScore(['emergency'], heart)).toBe(1);
    expect(capabilityMatchScore(['cardiology', 'cath_lab', 'emergency', 'icu'], heart)).toBe(5);
  });

  it('lists missing required capabilities without inventing any', () => {
    expect(missingCapabilities(['emergency'], triage('stroke'))).toEqual(['stroke_unit', 'neurology']);
    expect(missingCapabilities([], triage('general'))).toEqual(['emergency']);
    expect(missingCapabilities(['emergency'], triage('general'))).toEqual([]);
  });
});

describe('capability evidence hierarchy', () => {
  it('marks documented OSM emergency or specialty tags as OSM_DOCUMENTED', () => {
    const emergency = deriveCapabilityEvidence({
      source: 'osm',
      name: 'City Hospital',
      tags: { emergency: 'yes', 'healthcare:speciality': 'cardiology;emergency' },
    });
    expect(emergency.evidence).toBe('OSM_DOCUMENTED');
    expect(emergency.documentedEmergency).toBe(true);
    expect(emergency.explicitSpeciality).toBe(true);
    expect(emergency.capabilities).toEqual(expect.arrayContaining(['emergency', 'cardiology']));
  });

  it('prefers documented OSM tags over a Google phone when both exist', () => {
    const result = deriveCapabilityEvidence({
      source: 'google',
      name: 'City Hospital',
      phone: '+1 555 0100',
      types: ['hospital'],
      tags: { emergency: 'yes' },
    });
    expect(result.evidence).toBe('OSM_DOCUMENTED');
    expect(result.capabilities).toContain('emergency');
  });

  it('uses GOOGLE_PHONE_VERIFIED only for a Google phone without documented specialty tags', () => {
    const result = deriveCapabilityEvidence({
      source: 'google',
      name: 'Northside Medical Center',
      phone: '+1 555 0100',
      types: ['hospital'],
    });
    expect(result.evidence).toBe('GOOGLE_PHONE_VERIFIED');
    expect(result.capabilities).toContain('emergency');
  });

  it('infers specialties only from explicit name keywords', () => {
    expect(inferredCapabilitiesFromName('City Cardiac & Burns Centre')).toEqual(
      expect.arrayContaining(['cardiology', 'cath_lab', 'burns']),
    );
    expect(inferredCapabilitiesFromName('Family Hospital')).toEqual([]);
    expect(conditionKeywordCapabilities('Lahore Maternity Hospital')).toContain('maternity');
    const inferred = deriveCapabilityEvidence({ source: 'osm', name: 'Children Trauma Hospital' });
    expect(inferred.evidence).toBe('NAME_INFERRED');
    expect(inferred.capabilities).toEqual(expect.arrayContaining(['paediatrics', 'trauma']));
  });

  it('leaves a facility with no signal UNVERIFIED', () => {
    const result = deriveCapabilityEvidence({ source: 'osm', name: 'Family Hospital' });
    expect(result.evidence).toBe('UNVERIFIED');
    expect(result.capabilities).toEqual([]);
  });

  it('does not treat ambulance stations as emergency departments', () => {
    expect(capabilitiesFromOsmTags({ emergency: 'ambulance_station' })).toEqual([]);
    const result = deriveCapabilityEvidence({
      source: 'osm',
      name: 'Rescue Station',
      tags: { emergency: 'ambulance_station' },
    });
    expect(result.evidence).toBe('UNVERIFIED');
  });

  it('does not infer emergency capability from generic medical clinic names', () => {
    expect(capabilitiesFromGoogleTypes(['doctor'])).toEqual([]);
    expect(inferredCapabilitiesFromName('Medical Clinic')).toEqual([]);
  });

  it('orders badges from strongest to weakest evidence', () => {
    expect(evidenceRank('OSM_DOCUMENTED')).toBeLessThan(evidenceRank('GOOGLE_PHONE_VERIFIED'));
    expect(evidenceRank('GOOGLE_PHONE_VERIFIED')).toBeLessThan(evidenceRank('NAME_INFERRED'));
    expect(evidenceRank('NAME_INFERRED')).toBeLessThan(evidenceRank('UNVERIFIED'));
  });
});
