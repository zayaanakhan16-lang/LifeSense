import type { ConditionId, HazardCheck, RankedFacility, RouteOption } from '../types';
import { triage } from './triage';
import {
  isCapability,
  isConditionId,
  validateSymptomPayload,
  type SymptomInterpretation,
} from './symptom';
import type { Lang } from '../i18n';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
export const GROQ_PREFERENCE = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3-32b',
  'deepseek-r1-distill-llama-70b',
];

let lastAiError: string | null = null;

export function getAiError(): string | null {
  return lastAiError;
}

interface ModelCacheEntry { model: string; expires: number }
const modelCache = new Map<string, ModelCacheEntry>();

export async function resolveGroqModel(
  apiKey: string,
  fetcher: typeof fetch = fetch,
  preference: string[] = GROQ_PREFERENCE,
): Promise<string> {
  const cached = modelCache.get(apiKey.slice(-8));
  if (cached && cached.expires > Date.now()) return cached.model;
  try {
    const response = await fetcher(GROQ_MODELS_URL, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (response.ok) {
      const data = await response.json() as { data?: Array<{ id?: string; active?: boolean }> };
      const ids = (data.data ?? []).filter((model) => model.active !== false && model.id).map((model) => model.id as string);
      const model = preference.find((candidate) => ids.includes(candidate))
        ?? ids.find((id) => !/whisper|tts|guard|embed/i.test(id))
        ?? preference[0];
      modelCache.set(apiKey.slice(-8), { model, expires: Date.now() + 30 * 60 * 1000 });
      return model;
    }
  } catch {
    // The deterministic path remains available.
  }
  return preference[0];
}

function isReasoningModel(model: string): boolean {
  return /gpt-oss|qwen3|deepseek-r1|reason/i.test(model);
}

export interface HospitalReasoning {
  bestId: string;
  backupId?: string;
  nearestId?: string;
  reasons: Record<string, string>;
  routeRecommendation: 'fastest' | 'alternate' | 'flood-safe';
  cautions: string[];
}

export interface RouteReasoning {
  recommended: 'fastest' | 'alternate' | 'flood-safe';
  reason: string;
  cautions: string[];
}

interface ChatResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export function extractJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function chatJson(
  apiKey: string | undefined,
  system: string,
  user: string,
  maxTokens = 500,
  fetcher: typeof fetch = fetch,
): Promise<unknown> {
  if (!apiKey) return null;
  lastAiError = null;
  try {
    const model = await resolveGroqModel(apiKey, fetcher);
    const response = await fetcher(GROQ_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: isReasoningModel(model) ? Math.max(maxTokens, 1200) : maxTokens,
        ...(isReasoningModel(model) ? { reasoning_effort: 'low' } : {}),
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!response.ok) {
      lastAiError = response.status === 401 || response.status === 403
        ? 'AI key rejected. Deterministic ranking remains active.'
        : response.status === 429
          ? 'AI rate limit reached. Deterministic ranking remains active.'
          : 'AI is unavailable. Deterministic ranking remains active.';
      return null;
    }
    const data = await response.json() as ChatResponse;
    return extractJson(data.choices?.[0]?.message?.content ?? '');
  } catch {
    lastAiError = 'AI network error. Deterministic ranking remains active.';
    return null;
  }
}

const SYMPTOM_SYSTEM = `You are a conservative emergency triage text parser. Return JSON only.
Allowed condition chip IDs: heart, stroke, trauma, burns, maternity, child, snakebite, breathing, poisoning, dialysis, bleeding, general.
Schema: {"conditions":[{"chipId":"heart","confidence":0.0}],"urgency":"critical|urgent|moderate","requiredCapabilities":["cardiology"],"redFlags":["chest pain"],"languageDetected":"en"}
Rules: never invent hospitals, phone numbers, beds, blood, doctors or ETA. Use only the text. Confidence 0..1. Keep max three conditions. If unsure use general.`;

const HOSPITAL_SYSTEM = `You rank real hospitals by capability fit. Return JSON only. Never invent a facility ID, ETA, distance, capability or phone number. Use only the locked candidate facts.
Schema: {"bestId":"id","backupId":"id","nearestId":"id","reasons":{"id":"short factual reason"},"routeRecommendation":"fastest|alternate|flood-safe","cautions":["short caution"]}
Rules: bestId must be a candidate with the condition's primary capability if any candidate has it. nearestId must be the candidate with the smallest locked distance. Reasons must be short and must not contain digits. Never claim live beds, blood, doctors or empty beds.`;

const ROUTE_SYSTEM = `You pick between locked real route options. Return JSON only. Never change or invent an ETA, distance, route ID or number.
Schema: {"recommended":"fastest|alternate|flood-safe","reason":"short reason without digits","cautions":["short caution"]}
Rules: choose only an option ID present in the input. Prefer fastest unless a flood risk is present. Never claim a route is flood-free unless the hazard status is clear.`;

export async function interpretSymptomsAI(
  text: string,
  lang: Lang,
  apiKey?: string,
  fetcher: typeof fetch = fetch,
): Promise<SymptomInterpretation | null> {
  if (!apiKey || text.trim().length < 3) return null;
  const data = await chatJson(
    apiKey,
    SYMPTOM_SYSTEM,
    `Language hint: ${lang}. Patient text: ${text.slice(0, 800)}`,
    450,
    fetcher,
  );
  return validateSymptomPayload(data, lang);
}

function hasDigits(value: string): boolean {
  return /\d/.test(value);
}

export function validateHospitalReasoning(
  value: unknown,
  ranked: RankedFacility[],
  condition: ConditionId,
): HospitalReasoning | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  const byId = new Map(ranked.map((facility) => [facility.id, facility]));
  const bestId = typeof data.bestId === 'string' ? data.bestId : '';
  if (!byId.has(bestId)) return null;
  const backupId = typeof data.backupId === 'string' && byId.has(data.backupId) ? data.backupId : undefined;
  if (backupId === bestId) return null;
  const nearest = [...ranked].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))[0];
  const nearestId = typeof data.nearestId === 'string' && byId.has(data.nearestId) ? data.nearestId : undefined;
  if (nearest && nearestId !== nearest.id) return null;

  const primary = triage(condition).primary;
  const anyPrimary = ranked.some((facility) => facility.capabilities.includes(primary));
  if (anyPrimary && !byId.get(bestId)?.capabilities.includes(primary)) return null;

  const reasons: Record<string, string> = {};
  if (data.reasons && typeof data.reasons === 'object') {
    for (const [id, reason] of Object.entries(data.reasons as Record<string, unknown>)) {
      if (!byId.has(id) || typeof reason !== 'string') continue;
      const trimmed = reason.replace(/\s+/g, ' ').trim();
      if (!trimmed || trimmed.length > 220 || hasDigits(trimmed)) return null;
      if (/live (beds|blood|doctors)|empty bed|guaranteed/i.test(trimmed)) return null;
      reasons[id] = trimmed;
    }
  }

  const routeRecommendation = data.routeRecommendation === 'alternate' || data.routeRecommendation === 'flood-safe'
    ? data.routeRecommendation
    : 'fastest';
  const cautions = Array.isArray(data.cautions)
    ? data.cautions.filter((item): item is string => typeof item === 'string' && item.length <= 180 && !hasDigits(item)).slice(0, 4)
    : [];

  return { bestId, backupId, nearestId, reasons, routeRecommendation, cautions };
}

export function applyHospitalReasoning(
  ranked: RankedFacility[],
  reasoning: HospitalReasoning,
): RankedFacility[] {
  const byId = new Map(ranked.map((facility) => [facility.id, facility]));
  if (!byId.has(reasoning.bestId)) return ranked;
  const ordered: RankedFacility[] = [];
  const add = (id: string | undefined, rank: RankedFacility['rank']) => {
    if (!id) return;
    const facility = byId.get(id);
    if (!facility || ordered.some((item) => item.id === id)) return;
    ordered.push({ ...facility, rank, aiReason: reasoning.reasons[id] ?? facility.aiReason });
  };
  add(reasoning.bestId, 'best');
  add(reasoning.backupId, 'backup');
  add(reasoning.nearestId, 'nearest');
  for (const facility of ranked) {
    if (!ordered.some((item) => item.id === facility.id)) ordered.push({ ...facility, rank: 'other' });
  }
  return ordered;
}

export async function reasonHospitals(
  ranked: RankedFacility[],
  condition: ConditionId,
  hazard: HazardCheck | undefined,
  lang: Lang,
  apiKey?: string,
  fetcher: typeof fetch = fetch,
): Promise<HospitalReasoning | null> {
  if (!apiKey || ranked.length === 0) return null;
  const candidates = ranked.slice(0, 6).map((facility) => ({
    id: facility.id,
    name: facility.name,
    distanceKm: Math.round((facility.distanceKm ?? 0) * 10) / 10,
    etaMin: Math.round(facility.etaMin),
    trafficDelayMin: facility.route ? Math.round(facility.route.trafficDelayMin ?? 0) : 0,
    evidence: facility.evidence,
    capabilities: facility.capabilities,
    types: facility.types.slice(0, 8),
    tags: Object.fromEntries(Object.entries(facility.tags).filter(([key]) => ['emergency', 'healthcare', 'healthcare:speciality', 'speciality', 'name'].includes(key))),
    openNow: facility.openNow,
    openingHours: facility.openingHours?.slice(0, 160),
    hazardStatus: hazard?.status,
  }));
  const prompt = `Language: ${lang}. Condition: ${condition}. Required primary: ${triage(condition).primary}.
Locked candidates JSON: ${JSON.stringify(candidates)}
Return bestId, backupId, nearestId, reasons for any candidate, routeRecommendation, cautions.`;
  const data = await chatJson(apiKey, HOSPITAL_SYSTEM, prompt, 650, fetcher);
  return validateHospitalReasoning(data, ranked, condition);
}

export function validateRouteReasoning(
  value: unknown,
  options: RouteOption[],
): RouteReasoning | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  const ids = new Set(options.map((option) => option.id));
  const recommended = typeof data.recommended === 'string' && ids.has(data.recommended as RouteOption['id'])
    ? data.recommended as RouteOption['id']
    : null;
  if (!recommended) return null;
  const reason = typeof data.reason === 'string' ? data.reason.replace(/\s+/g, ' ').trim() : '';
  if (!reason || reason.length > 220 || hasDigits(reason)) return null;
  const cautions = Array.isArray(data.cautions)
    ? data.cautions.filter((item): item is string => typeof item === 'string' && !hasDigits(item)).slice(0, 4)
    : [];
  return { recommended, reason, cautions };
}

export async function reasonRoute(
  options: RouteOption[],
  hazard: HazardCheck | undefined,
  lang: Lang,
  apiKey?: string,
  fetcher: typeof fetch = fetch,
): Promise<RouteReasoning | null> {
  if (!apiKey || options.length < 2) return null;
  const locked = options.map((option) => ({
    id: option.id,
    durationMin: Math.round(option.route.durationMin),
    distanceKm: Math.round(option.route.distanceKm * 10) / 10,
    provider: option.route.provider,
    trafficDelayMin: Math.round(option.route.trafficDelayMin ?? 0),
  }));
  const prompt = `Language: ${lang}. Hazard: ${hazard?.status ?? 'unavailable'} (${hazard?.headline ?? 'no hazard check'}).
Locked route options: ${JSON.stringify(locked)}. Choose the recommended locked id.`;
  const data = await chatJson(apiKey, ROUTE_SYSTEM, prompt, 350, fetcher);
  return validateRouteReasoning(data, options);
}

export function conditionForChip(value: unknown): ConditionId | null {
  return isConditionId(value) ? value : null;
}

export function capabilityAllowed(value: unknown): boolean {
  return isCapability(value);
}
