import { describe, expect, it } from 'vitest';
import en from '../i18n/en';
import { LANGUAGES, MESSAGES, dirFor, interpolate, normalizeLang } from '../i18n';

const englishKeys = Object.keys(en).sort();
const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe('i18n coverage', () => {
  it('ships eight complete locales', () => {
    expect(LANGUAGES).toHaveLength(8);
    expect(LANGUAGES.map((language) => language.code)).toEqual(['en', 'es', 'ur', 'hi', 'ar', 'fr', 'pt', 'id']);
  });

  it('has no missing, extra or empty keys in any locale', () => {
    for (const language of LANGUAGES) {
      const messages = MESSAGES[language.code] as Record<string, string>;
      expect(Object.keys(messages).sort(), language.code).toEqual(englishKeys);
      for (const key of englishKeys) {
        expect(messages[key]?.trim().length, `${language.code}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('preserves placeholders across translations', () => {
    for (const language of LANGUAGES) {
      const messages = MESSAGES[language.code] as Record<string, string>;
      for (const key of englishKeys) {
        expect(placeholders(messages[key]), `${language.code}:${key}`).toEqual(placeholders(en[key as keyof typeof en]));
      }
    }
  });

  it('marks Urdu and Arabic as RTL and normalizes language tags', () => {
    expect(dirFor('ur')).toBe('rtl');
    expect(dirFor('ar')).toBe('rtl');
    expect(dirFor('en')).toBe('ltr');
    expect(normalizeLang('pt-BR')).toBe('pt');
    expect(normalizeLang('de-DE')).toBe('en');
  });

  it('interpolates variables without leaving known placeholders behind', () => {
    expect(interpolate('Navigate to {name}', { name: 'Kazi Hospital' })).toBe('Navigate to Kazi Hospital');
    expect(interpolate('Results ({count})', { count: 3 })).toBe('Results (3)');
  });
});
