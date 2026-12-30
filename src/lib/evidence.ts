import { CONDITION_RULES } from '../data/conditions';
import type { Capability, EvidenceBadge } from '../types';

export interface CapabilityInput {
  source: 'google' | 'osm';
  name: string;
  types?: string[];
  tags?: Record<string, string>;
  phone?: string;
}

const SPECIALITY_MAP: Record<string, Capability[]> = {
  cardiology: ['cardiology'],
  cardiac: ['cardiology'],
  heart: ['cardiology'],
  cardiac_surgery: ['cardiology', 'surgery'],
  cardiac_catheterization: ['cath_lab', 'cardiology'],
  cath_lab: ['cath_lab'],
  interventional_cardiology: ['cath_lab', 'cardiology'],
  neurology: ['neurology'],
  neurosurgery: ['neurology', 'surgery'],
  stroke: ['stroke_unit', 'neurology'],
  stroke_unit: ['stroke_unit', 'neurology'],
  trauma: ['trauma'],
  traumatology: ['trauma'],
  surgery: ['surgery'],
  general_surgery: ['surgery'],
  orthopaedics: ['orthopaedics'],
  orthopedic: ['orthopaedics'],
  orthopaedics_surgery: ['orthopaedics', 'surgery'],
  haematology: ['blood_bank'],
  hematology: ['blood_bank'],
  blood_bank: ['blood_bank'],
  burns: ['burns'],
  plastic_surgery: ['burns', 'surgery'],
  obstetrics: ['obstetrics'],
  gynaecology: ['gynaecology'],
  gynecology: ['gynaecology'],
  obstetrics_gynaecology: ['obstetrics', 'gynaecology'],
  maternity: ['maternity', 'obstetrics'],
  paediatrics: ['paediatrics'],
  pediatrics: ['paediatrics'],
  pulmonology: ['pulmonology'],
  respiratory: ['pulmonology'],
  dialysis: ['dialysis', 'nephrology'],
  nephrology: ['nephrology'],
  emergency: ['emergency'],
  emergency_medicine: ['emergency'],
  intensive_care: ['icu'],
  icu: ['icu'],
};

const NAME_KEYWORDS: Array<[RegExp, Capability[]]> = [
  [/cardiac|cardio|heart|coronary|cath\s*lab/i, ['cardiology', 'cath_lab']],
  [/stroke|neuro|brain/i, ['stroke_unit', 'neurology']],
  [/trauma|accident|ortho|fracture/i, ['trauma', 'orthopaedics']],
  [/burn|plastic/i, ['burns']],
  [/matern|obstetric|gynae|gyne|women|labour|labor/i, ['maternity', 'obstetrics', 'gynaecology']],
  [/child|children|paediatric|pediatric|kids/i, ['paediatrics']],
  [/pulmo|respiratory|lung|chest/i, ['pulmonology']],
  [/dialysis|renal|nephro|kidney/i, ['dialysis', 'nephrology']],
  [/blood\s*bank|haemato|hemato/i, ['blood_bank']],
  [/surg/i, ['surgery']],
  [/icu|intensive|critical\s*care/i, ['icu']],
];

function normalizeSpeciality(value: string): string {
  return value.trim().toLowerCase().replace(/[\s;]+/g, '_').replace(/-/g, '_');
}

export function capabilitiesFromOsmTags(tags: Record<string, string>): Capability[] {
  const found = new Set<Capability>();
  if (tags.emergency === 'yes' || tags['emergency:department'] === 'yes') found.add('emergency');
  if (tags.emergency === 'ambulance_station') return [];
  const specialities = [
    tags['healthcare:speciality'],
    tags['healthcare:speciality:en'],
    tags.speciality,
  ].filter(Boolean).join(';');
  for (const token of specialities.split(';')) {
    if (!token.trim()) continue;
    const mapped = SPECIALITY_MAP[normalizeSpeciality(token)];
    if (mapped) mapped.forEach((capability) => found.add(capability));
  }
  if (tags.healthcare === 'dialysis') {
    found.add('dialysis');
    found.add('nephrology');
  }
  if (tags.healthcare === 'hospital' && tags.emergency === 'yes') found.add('emergency');
  return [...found];
}

export function capabilitiesFromGoogleTypes(types: string[]): Capability[] {
  const found = new Set<Capability>();
  if (types.includes('hospital') || types.includes('general_hospital')) found.add('emergency');
  if (types.includes('doctor')) return [];
  return [...found];
}

export function inferredCapabilitiesFromName(name: string): Capability[] {
  const found = new Set<Capability>();
  for (const [pattern, capabilities] of NAME_KEYWORDS) {
    if (pattern.test(name)) capabilities.forEach((capability) => found.add(capability));
  }
  return [...found];
}

export function conditionKeywordCapabilities(name: string): Capability[] {
  const found = new Set<Capability>();
  for (const rule of Object.values(CONDITION_RULES)) {
    if (rule.nameKeywords.some((keyword) => name.toLowerCase().includes(keyword))) {
      found.add(rule.primary);
    }
  }
  return [...found];
}

export interface CapabilityEvidence {
  capabilities: Capability[];
  evidence: EvidenceBadge;
  documentedEmergency: boolean;
  explicitSpeciality: boolean;
  nameInferred: boolean;
}

export function deriveCapabilityEvidence(input: CapabilityInput): CapabilityEvidence {
  const tags = input.tags ?? {};
  const types = input.types ?? [];
  const osmCapabilities = capabilitiesFromOsmTags(tags);
  const googleCapabilities = capabilitiesFromGoogleTypes(types);
  const inferred = [
    ...inferredCapabilitiesFromName(input.name),
    ...conditionKeywordCapabilities(input.name),
  ];
  const documentedEmergency = tags.emergency === 'yes' || tags['emergency:department'] === 'yes';
  const explicitSpeciality = Boolean(tags['healthcare:speciality'] || tags.speciality);
  const nameInferred = inferred.length > 0;

  const capabilities = [...new Set([
    ...osmCapabilities,
    ...googleCapabilities,
    ...(input.source === 'osm' ? [] : []),
    ...inferred,
  ])];

  let evidence: EvidenceBadge = 'UNVERIFIED';
  if (documentedEmergency || explicitSpeciality) evidence = 'OSM_DOCUMENTED';
  else if (input.source === 'google' && Boolean(input.phone)) evidence = 'GOOGLE_PHONE_VERIFIED';
  else if (nameInferred) evidence = 'NAME_INFERRED';

  return { capabilities, evidence, documentedEmergency, explicitSpeciality, nameInferred };
}

export const EVIDENCE_ORDER: EvidenceBadge[] = [
  'OSM_DOCUMENTED',
  'GOOGLE_PHONE_VERIFIED',
  'NAME_INFERRED',
  'UNVERIFIED',
];

export function evidenceRank(badge: EvidenceBadge): number {
  return EVIDENCE_ORDER.indexOf(badge);
}
