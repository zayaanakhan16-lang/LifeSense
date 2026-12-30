import { CONDITION_RULES } from '../data/conditions';
import type { Capability, ConditionId } from '../types';

export interface TriageResult {
  condition: ConditionId;
  required: Capability[];
  primary: Capability;
  secondary: Capability[];
}

export function triage(condition: ConditionId): TriageResult {
  const rule = CONDITION_RULES[condition] ?? CONDITION_RULES.general;
  return {
    condition: rule.id,
    required: rule.required,
    primary: rule.primary,
    secondary: rule.required.filter((capability) => capability !== rule.primary),
  };
}

export function primaryCapability(condition: ConditionId): Capability {
  return triage(condition).primary;
}

export function capabilityMatchScore(facilityCapabilities: Capability[], result: TriageResult): number {
  const own = new Set(facilityCapabilities);
  const primaryHit = own.has(result.primary) ? 2 : 0;
  const secondaryHits = result.secondary.filter((capability) => own.has(capability)).length;
  return primaryHit + secondaryHits;
}

export function maxCapabilityScore(result: TriageResult): number {
  return 2 + result.secondary.length;
}

export function missingCapabilities(facilityCapabilities: Capability[], result: TriageResult): Capability[] {
  const own = new Set(facilityCapabilities);
  return result.required.filter((capability) => !own.has(capability));
}
