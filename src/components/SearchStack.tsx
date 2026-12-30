import { useEffect, useRef, useState } from 'react';
import type { ConditionId } from '../types';
import type { Lang } from '../i18n';
import { useI18n } from '../i18n';
import type { PlaceResult } from '../types';
import { CONDITION_KEY, CONDITION_ORDER } from '../data/conditions';
import {
  CloseIcon,
  ConditionIcon,
  GlobeIcon,
  InfoIcon,
  LocateIcon,
  MicIcon,
  MoreIcon,
  SearchIcon,
} from './Icons';
import { interpretSymptomsRules, type SymptomInterpretation } from '../lib/symptom';
import { getAiError, interpretSymptomsAI } from '../lib/ai';
import { speechRecognitionSupported, startSpeechInput } from '../lib/voice';

interface ConditionPillsProps {
  condition: ConditionId;
  onChange: (condition: ConditionId) => void;
}

export function ConditionPills({ condition, onChange }: ConditionPillsProps) {
  const { t } = useI18n();
  return (
    <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 pt-0.5" role="group" aria-label={t('conditions.label')}>
      {CONDITION_ORDER.map((item) => {
        const active = item === condition;
        return (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              active
                ? 'border-med bg-med text-white shadow-pill'
                : 'border-hairline bg-white/95 text-navy shadow-pill hover:border-med/40'
            }`}
            aria-pressed={active}
          >
            <ConditionIcon id={item} size={13} />
            {t(CONDITION_KEY[item])}
          </button>
        );
      })}
    </div>
  );
}

interface StatusPillsProps {
  provider: 'google' | 'osm';
  modeled: boolean;
  onLegend: () => void;
}

export function StatusPills({ provider, modeled, onLegend }: StatusPillsProps) {
  const { t } = useI18n();
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
      <span className="ls-pill h-7 min-h-0 shrink-0 gap-1 px-2 text-[10px] font-semibold">
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        {provider === 'google' ? t('status.googleRouting') : t('status.osmRouting')}
      </span>
      <span className="ls-pill h-7 min-h-0 shrink-0 gap-1 px-2 text-[10px] font-semibold">
        <InfoIcon size={11} className="text-med" />
        {t('status.triage')}
      </span>
      <button type="button" onClick={onLegend} className="ls-pill h-7 min-h-0 shrink-0 gap-1 px-2 text-[10px] font-semibold">
        <span className="flex gap-0.5">
          <span className="h-1.5 w-1.5 rounded-full bg-med" />
          <span className="h-1.5 w-1.5 rounded-full bg-navy" />
          <span className="h-1.5 w-1.5 rounded-full bg-muted/50" />
        </span>
        {t('status.legend')}
      </button>
      <span className="sr-only">{modeled ? t('status.liveOsm') : t('status.liveGoogle')}</span>
    </div>
  );
}

interface LegendPopoverProps {
  onClose: () => void;
}

export function LegendPopover({ onClose }: LegendPopoverProps) {
  const { t } = useI18n();
  const rows = [
    { color: 'bg-med', label: t('legend.documented'), glow: true },
    { color: 'bg-med/70', label: t('legend.googlePhone'), glow: true },
    { color: 'bg-med/35', label: t('legend.inferred'), glow: false },
    { color: 'bg-muted/40', label: t('legend.unverified'), glow: false },
    { color: 'bg-navy', label: t('legend.ambulance'), glow: false },
  ];
  return (
    <>
      <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label={t('common.cancel')} onClick={onClose} />
      <div className="absolute end-0 top-9 z-50 w-64 rounded-2xl border border-hairline bg-white p-3 shadow-float ls-fade-in">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-bold text-navy">{t('legend.title')}</span>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-muted hover:bg-cream" aria-label={t('common.cancel')}>
            <CloseIcon size={14} />
          </button>
        </div>
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center gap-2 text-[11px] text-muted">
              <span className={`h-3 w-3 shrink-0 rounded-full ${row.color} ${row.glow ? 'ring-4 ring-med/15' : ''}`} />
              {row.label}
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-hairline pt-2 text-[10px] leading-relaxed text-muted">
          <div className="flex items-start gap-1.5">
            <GlobeIcon size={12} className="mt-0.5 shrink-0 text-med" />
            <span>{t('status.triage')}</span>
          </div>
        </div>
      </div>
    </>
  );
}

interface SearchStackProps {
  query: string;
  onQuery: (value: string) => void;
  suggestions: PlaceResult[];
  searching: boolean;
  onSelect: (place: PlaceResult) => void;
  onMyLocation: () => void;
  locating: boolean;
  condition: ConditionId;
  onCondition: (condition: ConditionId) => void;
  symptom: string;
  onSymptom: (value: string) => void;
  groqKey?: string;
  provider: 'google' | 'osm';
  modeled: boolean;
  onPage: (page: 'how' | 'accuracy' | 'settings') => void;
  lang: Lang;
  onReportSos?: () => void;
}

export function SearchStack(props: SearchStackProps) {
  const { t } = useI18n();
  const [legend, setLegend] = useState(false);
  const [menu, setMenu] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interpretation, setInterpretation] = useState<SymptomInterpretation | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const lastSuggested = useRef<ConditionId | null>(null);
  const showSuggestions = focused && (props.searching || props.suggestions.length > 0 || props.query.trim().length >= 2);
  const topCondition = interpretation?.conditions[0];

  useEffect(() => {
    const text = props.symptom.trim();
    if (text.length < 4) {
      setInterpretation(null);
      setAiBusy(false);
      setAiError(null);
      lastSuggested.current = null;
      return;
    }
    const rules = interpretSymptomsRules(text, props.lang);
    setInterpretation(rules);
    if (rules.conditions[0].confidence >= 0.55) {
      lastSuggested.current = rules.conditions[0].chipId;
      props.onCondition(rules.conditions[0].chipId);
    }
    if (!props.groqKey) return;
    let cancelled = false;
    setAiBusy(true);
    setAiError(null);
    const timer = window.setTimeout(async () => {
      const ai = await interpretSymptomsAI(text, props.lang, props.groqKey);
      if (cancelled) return;
      setAiBusy(false);
      if (ai) {
        setInterpretation(ai);
        if (ai.conditions[0].confidence >= 0.5) {
          lastSuggested.current = ai.conditions[0].chipId;
          props.onCondition(ai.conditions[0].chipId);
        }
      } else {
        setAiError(getAiError());
      }
    }, 850);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.symptom, props.groqKey, props.lang]);

  useEffect(() => () => {
    stopListening.current?.();
  }, []);

  const toggleMic = () => {
    if (listening) {
      stopListening.current?.();
      setListening(false);
      return;
    }
    setVoiceError(false);
    if (!speechRecognitionSupported()) {
      setVoiceError(true);
      return;
    }
    const stop = startSpeechInput(
      props.lang,
      (text) => props.onSymptom(text),
      () => setListening(false),
      () => {
        setListening(false);
        setVoiceError(true);
      },
    );
    if (stop) {
      stopListening.current = stop;
      setListening(true);
    } else {
      setVoiceError(true);
    }
  };

  return (
    <div className="pointer-events-auto absolute start-3 top-[60px] z-30 w-[min(92vw,560px)] sm:start-4">
      <div className="relative">
        <div className="flex items-center gap-1.5">
          <div className="relative flex h-11 min-w-0 flex-1 items-center rounded-full border border-hairline bg-white shadow-float">
            <span className="ms-3 text-muted">
              <SearchIcon size={17} />
            </span>
            <input
              value={props.query}
              onChange={(event) => props.onQuery(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 180)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && props.suggestions[0]) props.onSelect(props.suggestions[0]);
              }}
              placeholder={t('search.placeholder')}
              className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[13px] font-medium text-navy outline-none placeholder:text-muted/80"
              aria-label={t('search.placeholder')}
              autoComplete="off"
            />
            {props.query && (
              <button
                type="button"
                onClick={() => props.onQuery('')}
                className="me-1 rounded-full p-2 text-muted hover:bg-cream"
                aria-label={t('common.cancel')}
              >
                <CloseIcon size={14} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={props.onMyLocation}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-gold/60 bg-[#FFF6D6] px-3 text-[11px] font-bold text-navy shadow-float transition-colors hover:bg-gold/30"
          >
            {props.locating ? <span className="ls-pulse" style={{ position: 'static', width: 8, height: 8, marginLeft: 0 }} /> : <LocateIcon size={15} className="text-navy" />}
            <span className="hidden sm:inline">{props.locating ? t('search.locating') : t('search.myLocation')}</span>
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu((value) => !value)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-white text-navy shadow-float hover:bg-cream"
              aria-label={t('nav.settings')}
              aria-expanded={menu}
            >
              <MoreIcon size={18} />
            </button>
            {menu && (
              <>
                <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label={t('common.cancel')} onClick={() => setMenu(false)} />
                <div className="absolute end-0 top-12 z-50 w-44 overflow-hidden rounded-2xl border border-hairline bg-white py-1 shadow-float ls-fade-in">
                  {(['how', 'accuracy', 'settings'] as const).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => {
                        props.onPage(page);
                        setMenu(false);
                      }}
                      className="block w-full px-3 py-2 text-start text-[12px] font-medium text-navy hover:bg-cream"
                    >
                      {page === 'how' ? t('nav.howItWorks') : page === 'accuracy' ? t('nav.accuracy') : t('nav.settings')}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {showSuggestions && (
          <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border border-hairline bg-white py-1 shadow-float ls-fade-in">
            {props.searching && <div className="px-3 py-2 text-[11px] text-muted">{t('search.searching')}</div>}
            {!props.searching && props.suggestions.length === 0 && props.query.trim().length >= 2 && (
              <div className="px-3 py-2 text-[11px] text-muted">{t('search.noResults')}</div>
            )}
            {props.suggestions.map((place) => (
              <button
                key={`${place.label}-${place.location.lat}-${place.location.lng}`}
                type="button"
                onClick={() => props.onSelect(place)}
                className="flex w-full items-start gap-2 px-3 py-2 text-start hover:bg-cream"
              >
                <span className="mt-0.5 text-med"><GlobeIcon size={14} /></span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-semibold text-navy">{place.name}</span>
                  <span className="block truncate text-[10px] text-muted">{place.label}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative mt-2 flex h-11 items-center rounded-full border border-hairline bg-white shadow-float">
        <span className="ms-3 text-med"><MicIcon size={16} /></span>
        <input
          value={props.symptom}
          onChange={(event) => props.onSymptom(event.target.value)}
          placeholder={t('symptom.placeholder')}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-[12.5px] font-medium text-navy outline-none placeholder:text-muted/80"
          aria-label={t('symptom.placeholder')}
          autoComplete="off"
        />
        {props.symptom && (
          <button
            type="button"
            onClick={() => {
              props.onSymptom('');
              setInterpretation(null);
              setVoiceError(false);
            }}
            className="me-0.5 rounded-full p-2 text-muted hover:bg-cream"
            aria-label={t('symptom.clear')}
          >
            <CloseIcon size={14} />
          </button>
        )}
        <button
          type="button"
          onClick={toggleMic}
          className={`me-1 flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
            listening ? 'border-[#D92D20] bg-[#FEE4E2] text-[#B42318] ls-pulse' : 'border-hairline bg-cream text-navy hover:bg-med-tint'
          }`}
          aria-label={listening ? t('symptom.listening') : t('symptom.mic')}
          aria-pressed={listening}
        >
          <MicIcon size={16} />
        </button>
      </div>

      {(interpretation || voiceError) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-hairline bg-white/95 px-2.5 py-1.5 shadow-pill">
          {interpretation && topCondition ? (
            <>
              <span className={`rounded-full px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide ${interpretation.source === 'ai' ? 'bg-med text-white' : 'bg-navy text-white'}`}>
                {interpretation.source === 'ai' ? t('symptom.ai') : t('symptom.match')}
              </span>
              <span className="text-[10px] font-bold text-navy">
                {t(CONDITION_KEY[topCondition.chipId])}
              </span>
              <span className="text-[9px] font-semibold text-med">
                {Math.round(topCondition.confidence * 100)}%
              </span>
              <span className="text-[8.5px] text-muted">
                {aiBusy ? `· ${t('symptom.thinking')}` : `· ${t('symptom.confirm')}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  props.onSymptom('');
                  setInterpretation(null);
                }}
                className="ms-auto rounded-full border border-hairline px-2 py-0.5 text-[8.5px] font-bold text-navy hover:bg-cream"
              >
                {t('symptom.clear')}
              </button>
            </>
          ) : (
            <span className="text-[9px] font-semibold text-warn">{t('symptom.unsupported')}</span>
          )}
        </div>
      )}
      {aiError && <p className="mt-1 rounded-full bg-[#FFF7ED] px-2.5 py-1 text-[8.5px] text-warn">{t('symptom.aiError')}</p>}

      <div className="mt-2">
        <ConditionPills condition={props.condition} onChange={props.onCondition} />
      </div>
      <div className="relative mt-1.5">
        <StatusPills provider={props.provider} modeled={props.modeled} onLegend={() => setLegend((value) => !value)} />
        {legend && <LegendPopover onClose={() => setLegend(false)} />}
      </div>
      {props.onReportSos && (
        <button
          type="button"
          onClick={props.onReportSos}
          className="mt-1.5 flex h-9 items-center gap-1.5 rounded-full bg-navy px-3 text-[10px] font-bold text-white shadow-pill hover:bg-navy-700"
        >
          <MicIcon size={12} className="text-gold" />
          {t('sos.reportButton')}
        </button>
      )}
      <span className="sr-only">{props.lang}</span>
    </div>
  );
}
