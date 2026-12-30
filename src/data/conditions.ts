import type { Capability, ConditionId } from '../types';
import type { MessageKey } from '../i18n';

export interface ConditionRule {
  id: ConditionId;
  required: Capability[];
  primary: Capability;
  nameKeywords: string[];
}

export const CONDITION_RULES: Record<ConditionId, ConditionRule> = {
  heart: {
    id: 'heart',
    required: ['cardiology', 'cath_lab', 'emergency', 'icu'],
    primary: 'cardiology',
    nameKeywords: ['cardiac', 'cardio', 'heart', 'cath lab', 'coronary'],
  },
  stroke: {
    id: 'stroke',
    required: ['stroke_unit', 'neurology', 'emergency'],
    primary: 'stroke_unit',
    nameKeywords: ['stroke', 'neuro', 'brain'],
  },
  trauma: {
    id: 'trauma',
    required: ['trauma', 'surgery', 'orthopaedics', 'emergency', 'blood_bank'],
    primary: 'trauma',
    nameKeywords: ['trauma', 'accident', 'ortho', 'fracture'],
  },
  burns: {
    id: 'burns',
    required: ['burns', 'emergency', 'icu'],
    primary: 'burns',
    nameKeywords: ['burn', 'burns', 'plastic'],
  },
  maternity: {
    id: 'maternity',
    required: ['obstetrics', 'gynaecology', 'maternity', 'emergency'],
    primary: 'maternity',
    nameKeywords: ['maternity', 'maternal', 'obstetric', 'gynae', 'gyne', 'women', 'labour', 'labor'],
  },
  child: {
    id: 'child',
    required: ['paediatrics', 'emergency', 'icu'],
    primary: 'paediatrics',
    nameKeywords: ['child', 'children', 'paediatric', 'pediatric', 'kids'],
  },
  snakebite: {
    id: 'snakebite',
    required: ['emergency', 'icu'],
    primary: 'emergency',
    nameKeywords: ['snake', 'venom', 'antivenom'],
  },
  breathing: {
    id: 'breathing',
    required: ['pulmonology', 'emergency', 'icu'],
    primary: 'pulmonology',
    nameKeywords: ['pulmo', 'chest', 'respiratory', 'lung'],
  },
  poisoning: {
    id: 'poisoning',
    required: ['emergency', 'icu'],
    primary: 'emergency',
    nameKeywords: ['poison', 'toxic'],
  },
  dialysis: {
    id: 'dialysis',
    required: ['dialysis', 'nephrology'],
    primary: 'dialysis',
    nameKeywords: ['dialysis', 'renal', 'nephro', 'kidney'],
  },
  bleeding: {
    id: 'bleeding',
    required: ['surgery', 'emergency', 'blood_bank'],
    primary: 'surgery',
    nameKeywords: ['blood bank', 'haemato', 'hemato', 'surgery'],
  },
  general: {
    id: 'general',
    required: ['emergency'],
    primary: 'emergency',
    nameKeywords: ['emergency'],
  },
};

export const CONDITION_ORDER: ConditionId[] = [
  'heart', 'stroke', 'trauma', 'burns', 'maternity', 'child',
  'snakebite', 'breathing', 'poisoning', 'dialysis', 'bleeding', 'general',
];

export const CONDITION_KEY: Record<ConditionId, MessageKey> = {
  heart: 'condition.heart',
  stroke: 'condition.stroke',
  trauma: 'condition.trauma',
  burns: 'condition.burns',
  maternity: 'condition.maternity',
  child: 'condition.child',
  snakebite: 'condition.snakebite',
  breathing: 'condition.breathing',
  poisoning: 'condition.poisoning',
  dialysis: 'condition.dialysis',
  bleeding: 'condition.bleeding',
  general: 'condition.general',
};
