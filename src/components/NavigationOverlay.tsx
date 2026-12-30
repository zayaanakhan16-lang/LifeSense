import { useEffect, useRef, useState } from 'react';
import type { HazardCheck, RouteOption, RouteResult } from '../types';
import { MANEUVER_KEY, type NavProgress } from '../lib/nav';
import { useI18n } from '../i18n';
import { formatDistance } from '../lib/geo';
import { arrivalPhrase, capabilityPhrase, hazardPhrase, maneuverPhrase, speak, stopSpeaking } from '../lib/voice';
import { AlertIcon, CloseIcon, ListIcon, PlayIcon, RepeatIcon, SpeakerIcon, SpeakerOffIcon, StopIcon, TurnIcon } from './Icons';

interface NavigationOverlayProps {
  route: RouteResult;
  progress: NavProgress | null;
  started: boolean;
  simulation: boolean;
  gpsDenied: boolean;
  units: 'km' | 'mi';
  destinationName: string;
  destinationCapabilities: string[];
  hazard?: HazardCheck;
  routeOptions: RouteOption[];
  activeOptionId: RouteOption['id'];
  routeReason?: string;
  onSelectRoute: (option: RouteOption) => void;
  onStart: () => void;
  onExit: () => void;
  onSimulate: () => void;
}

export function NavigationOverlay(props: NavigationOverlayProps) {
  const { lang, t } = useI18n();
  const [showSteps, setShowSteps] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const announced = useRef<Set<string>>(new Set());
  const startedSpoken = useRef(false);
  const step = props.progress ? props.route.steps[props.progress.stepIndex] : props.route.steps[0];
  const remainingMin = props.progress?.remainingMin ?? props.route.durationMin;
  const remainingKm = props.progress?.remainingKm ?? props.route.distanceKm;
  const distanceToManeuver = props.progress?.distanceToManeuverKm ?? (step ? step.distanceM / 1000 : 0);
  const currentPhrase = props.progress?.arrived
    ? arrivalPhrase(props.destinationName, t)
    : maneuverPhrase(step, distanceToManeuver * 1000, props.units, t);

  useEffect(() => {
    if (!props.started || !voiceOn) return;
    if (!startedSpoken.current) {
      startedSpoken.current = true;
      speak(capabilityPhrase(props.destinationName, props.destinationCapabilities, t), lang);
    }
    if (props.hazard?.status === 'risk' && !announced.current.has('hazard')) {
      announced.current.add('hazard');
      window.setTimeout(() => speak(hazardPhrase(t), lang), 2600);
    }
    if (props.progress?.arrived && !announced.current.has('arrived')) {
      announced.current.add('arrived');
      speak(arrivalPhrase(props.destinationName, t), lang);
      return;
    }
    if (!step || props.progress?.arrived) return;
    const meters = distanceToManeuver * 1000;
    const threshold = meters <= 60 ? 50 : meters <= 260 ? 200 : meters <= 620 ? 500 : null;
    if (!threshold) return;
    const key = `${props.progress?.stepIndex ?? 0}:${threshold}`;
    if (announced.current.has(key)) return;
    announced.current.add(key);
    speak(maneuverPhrase(step, meters, props.units, t), lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.started, voiceOn, props.progress?.stepIndex, Math.round(distanceToManeuver * 100), props.progress?.arrived, props.hazard?.status]);

  useEffect(() => () => stopSpeaking(), []);

  return (
    <>
      <div className="pointer-events-auto absolute inset-x-2 top-[58px] z-40 mx-auto max-w-[560px] sm:top-[60px]">
        <div className="flex items-center gap-2 rounded-2xl border border-hairline bg-white/95 p-2 shadow-float backdrop-blur-xl ls-fade-in">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-med text-white">
            <TurnIcon maneuver={step?.maneuver ?? 'straight'} size={27} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-extrabold leading-tight text-navy">
              {props.progress?.arrived
                ? t('nav.arrived')
                : t('nav.rightIn', { distance: formatDistance(distanceToManeuver, props.units) })}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-muted">
              {step?.road && <span className="truncate">{t('nav.onRoad', { road: step.road })}</span>}
              <span className="shrink-0">·</span>
              <span className="shrink-0">{t('nav.remaining', { min: Math.max(1, Math.round(remainingMin)), km: formatDistance(remainingKm, props.units) })}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1">
              {props.destinationCapabilities.length > 0 && (
                <span className="truncate text-[8px] font-semibold text-med">
                  {props.destinationCapabilities.slice(0, 3).join(' · ')}
                </span>
              )}
              {props.simulation && (
                <span className="inline-flex rounded-full bg-gold/30 px-1.5 py-0.5 text-[8px] font-bold text-navy">
                  {t('nav.simulation')}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={props.onExit}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline text-muted hover:bg-cream"
            aria-label={t('nav.exit')}
          >
            <CloseIcon size={16} />
          </button>
        </div>
        {props.gpsDenied && !props.simulation && (
          <p className="mx-auto mt-1 w-fit rounded-full bg-white/90 px-2.5 py-1 text-[9px] font-semibold text-warn shadow-pill">
            {t('nav.gpsDenied')}
          </p>
        )}
        {props.hazard?.status === 'risk' && (
          <div className="mx-auto mt-1 flex max-w-[520px] items-start gap-1.5 rounded-2xl border border-warn/40 bg-[#FFF7ED]/95 px-2.5 py-1.5 shadow-float backdrop-blur-xl">
            <AlertIcon size={13} className="mt-0.5 shrink-0 text-warn" />
            <div className="min-w-0 text-[8.5px] leading-snug text-warn">
              <span className="font-bold">{t('hazard.risk')}</span>
              <span className="ms-1 text-muted">{t('hazard.banner')}</span>
            </div>
          </div>
        )}
        {props.routeOptions.length > 1 && (
          <div className="mx-auto mt-1 flex max-w-[520px] items-center gap-1 overflow-x-auto rounded-full border border-hairline bg-white/95 p-1 shadow-pill backdrop-blur-xl">
            {props.routeOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => props.onSelectRoute(option)}
                className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[9px] font-bold ${
                  props.activeOptionId === option.id ? 'bg-med text-white' : 'text-navy hover:bg-cream'
                }`}
              >
                {option.id === 'fastest' ? t('route.fastest') : props.hazard?.status === 'risk' ? t('route.floodAware') : t('route.alternate')}
                <span className="text-[8px] opacity-80">{formatDistance(option.route.distanceKm, props.units)} · {Math.max(1, Math.round(option.route.durationMin))} {t('units.min')}</span>
              </button>
            ))}
            {props.routeReason && <span className="ms-1 shrink-0 truncate px-1 text-[8px] font-medium text-muted" title={props.routeReason}>{t('ai.assisted')} · {props.routeReason}</span>}
          </div>
        )}
      </div>

      <div className="pointer-events-auto absolute inset-x-0 bottom-4 z-40 flex flex-col items-center gap-2 px-3">
        {showSteps && (
          <div className="no-scrollbar max-h-[42vh] w-full max-w-[460px] overflow-y-auto rounded-2xl border border-hairline bg-white/96 p-2 shadow-float backdrop-blur-xl ls-slide-up">
            <div className="mb-1 flex items-center justify-between px-1">
              <span className="text-[11px] font-bold text-navy">{t('nav.stepsTitle')}</span>
              <button type="button" onClick={() => setShowSteps(false)} className="rounded-full p-1 text-muted hover:bg-cream" aria-label={t('common.done')}>
                <CloseIcon size={13} />
              </button>
            </div>
            <ol className="space-y-1">
              {props.route.steps.map((stepItem, index) => (
                <li
                  key={`${stepItem.cumulativeM}-${index}`}
                  className={`flex items-start gap-2 rounded-xl px-2 py-1.5 ${
                    props.progress?.stepIndex === index ? 'bg-med-tint' : ''
                  }`}
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-navy shadow-pill">
                    <TurnIcon maneuver={stepItem.maneuver} size={15} />
                  </span>
                  <span className="min-w-0 flex-1 text-[10px] leading-snug">
                    <span className="font-bold text-navy">{t(MANEUVER_KEY[stepItem.maneuver])}</span>
                    {stepItem.road && <span className="text-muted"> {t('nav.onRoad', { road: stepItem.road })}</span>}
                  </span>
                  <span className="shrink-0 text-[9px] font-semibold text-muted">{formatDistance(stepItem.distanceM / 1000, props.units)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="flex items-center gap-1.5 rounded-full border border-hairline bg-white/95 p-1.5 shadow-float backdrop-blur-xl">
          {!props.started ? (
            <button
              type="button"
              onClick={props.onStart}
              className="flex h-11 items-center gap-1.5 rounded-full bg-med px-4 text-[12px] font-bold text-white hover:bg-med-hover"
            >
              <PlayIcon size={15} />
              {t('nav.start')}
            </button>
          ) : (
            <button
              type="button"
              onClick={props.onExit}
              className="flex h-11 items-center gap-1.5 rounded-full bg-navy px-4 text-[12px] font-bold text-white hover:bg-navy-700"
            >
              <StopIcon size={15} />
              {t('nav.exit')}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (voiceOn) stopSpeaking();
              setVoiceOn((value) => !value);
            }}
            className={`flex h-11 w-11 items-center justify-center rounded-full border ${
              voiceOn ? 'border-med/30 bg-med-tint text-med' : 'border-hairline bg-white text-muted'
            }`}
            aria-label={voiceOn ? t('voice.mute') : t('voice.unmute')}
            aria-pressed={voiceOn}
          >
            {voiceOn ? <SpeakerIcon size={16} /> : <SpeakerOffIcon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => speak(currentPhrase, lang)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-white text-navy hover:bg-cream"
            aria-label={t('voice.repeat')}
            title={t('voice.repeat')}
          >
            <RepeatIcon size={15} />
          </button>
          <button
            type="button"
            onClick={props.onSimulate}
            className={`flex h-11 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold ${
              props.simulation ? 'border-med bg-med-tint text-med' : 'border-hairline bg-white text-navy hover:bg-cream'
            }`}
          >
            <PlayIcon size={13} />
            {t('nav.simulate')}
          </button>
          <button
            type="button"
            onClick={() => setShowSteps((value) => !value)}
            className="flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-[11px] font-bold text-navy hover:bg-cream"
            aria-expanded={showSteps}
          >
            <ListIcon size={14} />
            {t('nav.steps')}
            <span className="rounded-full bg-cream px-1.5 text-[9px]">{props.route.steps.length}</span>
          </button>
        </div>
      </div>
    </>
  );
}
