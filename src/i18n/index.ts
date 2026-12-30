import { createContext, useContext } from 'react';
import en, { type MessageKey, type Messages } from './en';
import es from './es';
import ur from './ur';
import hi from './hi';
import ar from './ar';
import fr from './fr';
import pt from './pt';
import id from './id';

export type Lang = 'en' | 'es' | 'ur' | 'hi' | 'ar' | 'fr' | 'pt' | 'id';

export interface LanguageMeta {
  code: Lang;
  label: string;
  native: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageMeta[] = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { code: 'es', label: 'Spanish', native: 'Español', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', native: 'اردو', dir: 'rtl' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr' },
  { code: 'pt', label: 'Portuguese', native: 'Português', dir: 'ltr' },
  { code: 'id', label: 'Indonesian', native: 'Bahasa Indonesia', dir: 'ltr' },
];

export const MESSAGES: Record<Lang, Messages> = { en, es, ur, hi, ar, fr, pt, id };

export const STORAGE_KEY = 'lifesense.lang';

export function dirFor(lang: Lang): 'ltr' | 'rtl' {
  return LANGUAGES.find((l) => l.code === lang)?.dir ?? 'ltr';
}

export function normalizeLang(value: string | null | undefined): Lang {
  if (!value) return 'en';
  const base = value.toLowerCase().split('-')[0];
  return (LANGUAGES.some((l) => l.code === base) ? base : 'en') as Lang;
}

export function detectLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeLang(stored);
    return normalizeLang(navigator.language);
  } catch {
    return 'en';
  }
}

export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => (vars[key] === undefined ? `{${key}}` : String(vars[key])));
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export interface I18nValue {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  t: Translate;
}

export const I18nContext = createContext<I18nValue>({
  lang: 'en',
  dir: 'ltr',
  t: (key, vars) => interpolate(MESSAGES.en[key] ?? key, vars),
});

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}

export type { MessageKey, Messages };
