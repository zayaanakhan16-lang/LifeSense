import type { NavStep } from '../types';
import type { Lang, Translate } from '../i18n';
import { MANEUVER_KEY } from './nav';
import { formatDistance } from './geo';

export const SPEECH_LANG: Record<Lang, string> = {
  en: 'en-US', es: 'es-ES', ur: 'ur-PK', hi: 'hi-IN', ar: 'ar-SA',
  fr: 'fr-FR', pt: 'pt-BR', id: 'id-ID',
};

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

export function speak(text: string, lang: Lang, rate = 0.95): boolean {
  if (!text || !speechSupported()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG[lang];
    utterance.rate = rate;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (speechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Speech synthesis can be unavailable in some browsers.
    }
  }
}

export function maneuverPhrase(
  step: NavStep | undefined,
  distanceM: number,
  units: 'km' | 'mi',
  t: Translate,
): string {
  if (!step) return '';
  const distance = formatDistance(distanceM / 1000, units);
  const maneuver = t(MANEUVER_KEY[step.maneuver]);
  const road = step.road ? ` ${t('voice.onto', { road: step.road })}` : '';
  return `${t('voice.in', { distance })}, ${t('voice.turn')} ${maneuver.toLocaleLowerCase()}${road}`;
}

export function arrivalPhrase(name: string, t: Translate): string {
  return t('voice.arrived', { name });
}

export function capabilityPhrase(name: string, capabilities: string[], t: Translate): string {
  return t('voice.capability', {
    name,
    capabilities: capabilities.join(', '),
  });
}

export function hazardPhrase(t: Translate): string {
  return t('voice.hazard');
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function speechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const candidate = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return Boolean(candidate.SpeechRecognition || candidate.webkitSpeechRecognition);
}

export function startSpeechInput(
  lang: Lang,
  onTranscript: (text: string) => void,
  onEnd: () => void,
  onError: () => void,
): (() => void) | null {
  if (typeof window === 'undefined') return null;
  const candidate = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  const Ctor = candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition;
  if (!Ctor) return null;
  try {
    const recognition = new Ctor();
    recognition.lang = SPEECH_LANG[lang];
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = '';
      for (let index = 0; index < event.results.length; index += 1) {
        text += event.results[index][0]?.transcript ?? '';
      }
      if (text.trim()) onTranscript(text.trim());
    };
    recognition.onerror = onError;
    recognition.onend = onEnd;
    recognition.start();
    return () => {
      try {
        recognition.abort();
      } catch {
        // Ignore abort errors.
      }
    };
  } catch {
    onError();
    return null;
  }
}
