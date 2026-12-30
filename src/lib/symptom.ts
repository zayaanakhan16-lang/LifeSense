import type { Capability, ConditionId } from '../types';
import { CONDITION_ORDER } from '../data/conditions';
import { triage } from './triage';
import type { Lang } from '../i18n';

export type SymptomUrgency = 'critical' | 'urgent' | 'moderate';

export interface SymptomCondition {
  chipId: ConditionId;
  confidence: number;
}

export interface SymptomInterpretation {
  conditions: SymptomCondition[];
  urgency: SymptomUrgency;
  requiredCapabilities: Capability[];
  redFlags: string[];
  languageDetected: string;
  source: 'rules' | 'ai';
}

const PATTERNS: Record<ConditionId, Array<[RegExp, number]>> = {
  heart: [
    [/chest\s*pain|crushing chest|heart attack|cardiac|angina| myocardial/i, 0.9],
    [/dolor (de|en el) pecho|infarto|ataque al corazón/i, 0.85],
    [/صدر|دل کا دورہ|دل میں درد|سینے میں درد/i, 0.85],
    [/सीने में दर्द|दिल का दौरा|हार्ट अटैक/i, 0.85],
    [/poitrine|infarctus|cardiaque/i, 0.8],
    [/peito|infarto|cardíaco/i, 0.8],
    [/nyeri dada|serangan jantung|jantung/i, 0.8],
  ],
  stroke: [
    [/stroke|face droop|slurred speech|arm weakness|fast test|tia/i, 0.92],
    [/derrame|ictus|accidente cerebrovascular/i, 0.85],
    [/سکتہ|فالج|منہ ٹیڑھا/i, 0.85],
    [/स्ट्रोक|लकवा|बोली लड़खड़ाना/i, 0.85],
    [/avc|attaque cérébrale/i, 0.8],
    [/acidente vascular|derrame/i, 0.8],
    [/stroke|wajah miring|bicara pelo/i, 0.8],
  ],
  trauma: [
    [/(car |motorcycle |bike )?accident|crash|collision|trauma|fell|fall from|fracture|broken bone|injury/i, 0.82],
    [/accidente|choque|caída|fractura|herida/i, 0.78],
    [/حادثہ|چوٹ|ہڈی ٹوٹ|گر گیا/i, 0.78],
    [/दुर्घटना|चोट|हड्डी टूट|गिर गया/i, 0.78],
    [/accident|chute|fracture|blessure/i, 0.75],
    [/acidente|queda|fratura|ferimento/i, 0.75],
    [/kecelakaan|jatuh|patah tulang|luka/i, 0.75],
  ],
  burns: [
    [/burn|scald|fire injury|boiling water|chemical burn/i, 0.9],
    [/quemadura|escaldadura/i, 0.85],
    [/جلنا|جل گیا|آگ/i, 0.85],
    [/जलन|जल गया|आग/i, 0.85],
    [/brûlure|ébouillanté/i, 0.8],
    [/queimadura|escaldadura/i, 0.8],
    [/luka bakar|terbakar/i, 0.8],
  ],
  maternity: [
    [/pregnan|labour|labor|contraction|water broke|obstetric|maternal|postpartum|pregnant bleeding/i, 0.9],
    [/embaraz|parto|contracción|sangrado embarazo/i, 0.85],
    [/حاملہ|زچگی|درد زہ|پیدائش/i, 0.85],
    [/गर्भवती|प्रसव|लेबर|बच्चा होने/i, 0.85],
    [/enceinte|accouchement|contraction/i, 0.8],
    [/grávida|parto|contração/i, 0.8],
    [/hamil|melahirkan|kontraksi/i, 0.8],
  ],
  child: [
    [/child|children|baby|infant|toddler|pediatric|paediatric|kid.*fever|fever.*child/i, 0.85],
    [/niño|bebé|fiebre|pediátrico/i, 0.78],
    [/بچہ|بچی|شیر خوار|بخار/i, 0.78],
    [/बच्चा|शिशु|बुखार|बच्चों/i, 0.78],
    [/enfant|bébé|fièvre|pédiatrique/i, 0.75],
    [/criança|bebê|febre|pediátrico/i, 0.75],
    [/anak|bayi|demam/i, 0.75],
  ],
  snakebite: [
    [/snake\s*bite|snakebite|bitten by (a )?snake|venom|antivenom/i, 0.95],
    [/mordedura de serpiente|víbora/i, 0.85],
    [/سانپ|زہر/i, 0.85],
    [/सांप|जहर/i, 0.85],
    [/morsure de serpent|vipère/i, 0.8],
    [/mordida de cobra|serpente/i, 0.8],
    [/gigitan ular|ular/i, 0.8],
  ],
  breathing: [
    [/can'?t breathe|cannot breathe|short(ness)? of breath|breathless|wheez|asthma|choking|suffocat/i, 0.9],
    [/no puede respirar|falta de aire|asma/i, 0.85],
    [/سانس|دمہ|گھٹن/i, 0.85],
    [/सांस|दमा|घुटन/i, 0.85],
    [/respirer|essoufflement|asthme/i, 0.8],
    [/respirar|falta de ar|asma/i, 0.8],
    [/sesak napas|asma|tidak bisa bernapas/i, 0.8],
  ],
  poisoning: [
    [/poison|overdose|swallowed (pills|chemical)|toxic|pesticide|ingested/i, 0.9],
    [/veneno|sobredosis|intoxicación/i, 0.85],
    [/زہر|اوور ڈوز/i, 0.85],
    [/ज़हर|जहर|ओवरडोज़/i, 0.85],
    [/poison|surdose|intoxication/i, 0.8],
    [/veneno|overdose|intoxicação/i, 0.8],
    [/racun|overdosis|keracunan/i, 0.8],
  ],
  dialysis: [
    [/dialysis|kidney failure|renal|nephro|missed dialysis/i, 0.9],
    [/diálisis|riñón|renal/i, 0.85],
    [/ڈائیلاسز|گردہ/i, 0.85],
    [/डायलिसिस|गुर्दा|किडनी/i, 0.85],
    [/dialyse|rein|rénal/i, 0.8],
    [/diálise|rim|renal/i, 0.8],
    [/dialisis|ginjal/i, 0.8],
  ],
  bleeding: [
    [/severe bleeding|heavy bleeding|bleeding (a lot|heavily)|hemorrhage|haemorrhage|blood loss|won'?t stop bleeding/i, 0.92],
    [/sangrado|hemorragia/i, 0.85],
    [/خون|خون بہنا/i, 0.85],
    [/खून|रक्तस्राव/i, 0.85],
    [/saignement|hémorragie/i, 0.8],
    [/sangramento|hemorragia/i, 0.8],
    [/perdarahan|berdarah/i, 0.8],
  ],
  general: [
    [/unconscious|collapsed|not responding|emergency|urgent help/i, 0.7],
    [/inconsciente|emergencia|urgencia/i, 0.65],
    [/بے ہوش|ایمرجنسی/i, 0.65],
    [/बेहोश|आपातकाल/i, 0.65],
    [/inconscient|urgence/i, 0.6],
    [/inconsciente|emergência/i, 0.6],
    [/tidak sadar|darurat/i, 0.6],
  ],
};

const RED_FLAG_PATTERNS: Array<[RegExp, string]> = [
  [/can'?t breathe|cannot breathe|not breathing|choking/i, 'airway'],
  [/unconscious|not responding|collapsed/i, 'unconscious'],
  [/severe bleeding|won'?t stop bleeding|hemorrhage|haemorrhage/i, 'severe bleeding'],
  [/chest pain|crushing chest|heart attack/i, 'chest pain'],
  [/stroke|face droop|slurred speech/i, 'stroke FAST'],
  [/snake|venom/i, 'snakebite'],
  [/poison|overdose|toxic/i, 'poisoning'],
  [/pregnant.*bleed|bleeding.*pregnan/i, 'pregnancy bleeding'],
];

const URGENCY_BY_CONDITION: Record<ConditionId, SymptomUrgency> = {
  heart: 'critical',
  stroke: 'critical',
  trauma: 'urgent',
  burns: 'urgent',
  maternity: 'urgent',
  child: 'urgent',
  snakebite: 'critical',
  breathing: 'critical',
  poisoning: 'critical',
  dialysis: 'urgent',
  bleeding: 'critical',
  general: 'moderate',
};

const CAPABILITY_NAMES = new Set<Capability>([
  'emergency', 'cardiology', 'cath_lab', 'icu', 'stroke_unit', 'neurology', 'trauma',
  'surgery', 'orthopaedics', 'blood_bank', 'burns', 'obstetrics', 'gynaecology',
  'maternity', 'paediatrics', 'pulmonology', 'dialysis', 'nephrology',
]);

export function isConditionId(value: unknown): value is ConditionId {
  return typeof value === 'string' && (CONDITION_ORDER as string[]).includes(value);
}

export function isCapability(value: unknown): value is Capability {
  return typeof value === 'string' && CAPABILITY_NAMES.has(value as Capability);
}

export function interpretSymptomsRules(text: string, language: string = 'en'): SymptomInterpretation {
  const normalized = text.trim();
  const conditions: SymptomCondition[] = [];
  for (const condition of CONDITION_ORDER) {
    let best = 0;
    for (const [pattern, weight] of PATTERNS[condition]) {
      if (pattern.test(normalized)) best = Math.max(best, weight);
    }
    if (best > 0) {
      const confidence = Math.min(0.96, best + (best >= 0.9 ? 0.04 : 0));
      conditions.push({ chipId: condition, confidence: Math.round(confidence * 100) / 100 });
    }
  }
  conditions.sort((a, b) => b.confidence - a.confidence || CONDITION_ORDER.indexOf(a.chipId) - CONDITION_ORDER.indexOf(b.chipId));
  if (conditions.length === 0) {
    conditions.push({ chipId: 'general', confidence: 0.35 });
  }
  const top = conditions[0].chipId;
  const redFlags = RED_FLAG_PATTERNS.filter(([pattern]) => pattern.test(normalized)).map(([, label]) => label);
  return {
    conditions: conditions.slice(0, 3),
    urgency: redFlags.length > 0 ? URGENCY_BY_CONDITION[top] : URGENCY_BY_CONDITION[top] === 'critical' ? 'urgent' : URGENCY_BY_CONDITION[top],
    requiredCapabilities: triage(top).required,
    redFlags,
    languageDetected: language,
    source: 'rules',
  };
}

export function validateSymptomPayload(value: unknown, fallbackLanguage = 'en'): SymptomInterpretation | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  const rawConditions = Array.isArray(data.conditions) ? data.conditions : [];
  const conditions: SymptomCondition[] = [];
  for (const item of rawConditions) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    if (!isConditionId(entry.chipId)) continue;
    const confidence = typeof entry.confidence === 'number' ? entry.confidence : NaN;
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) continue;
    conditions.push({ chipId: entry.chipId, confidence: Math.round(confidence * 100) / 100 });
  }
  if (conditions.length === 0) return null;
  conditions.sort((a, b) => b.confidence - a.confidence);
  const urgency = data.urgency === 'critical' || data.urgency === 'urgent' || data.urgency === 'moderate'
    ? data.urgency
    : 'urgent';
  const redFlags = Array.isArray(data.redFlags)
    ? data.redFlags.filter((flag): flag is string => typeof flag === 'string').slice(0, 8)
    : [];
  return {
    conditions: conditions.slice(0, 3),
    urgency,
    requiredCapabilities: triage(conditions[0].chipId).required,
    redFlags,
    languageDetected: typeof data.languageDetected === 'string' ? data.languageDetected : fallbackLanguage,
    source: 'ai',
  };
}

export function languageTag(lang: Lang): string {
  return {
    en: 'en-US', es: 'es-ES', ur: 'ur-PK', hi: 'hi-IN', ar: 'ar-SA',
    fr: 'fr-FR', pt: 'pt-BR', id: 'id-ID',
  }[lang];
}
