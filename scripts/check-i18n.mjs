import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const LANGS = ['en', 'es', 'ur', 'hi', 'ar', 'fr', 'pt', 'id'];
const RTL = new Set(['ur', 'ar']);

function parseLocale(lang) {
  const path = resolve(process.cwd(), `src/i18n/${lang}.ts`);
  const source = readFileSync(path, 'utf8');
  const entries = new Map();
  const duplicates = new Set();
  const pattern = /^\s*'([^']+)':\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')\s*,?\s*$/gm;
  for (const match of source.matchAll(pattern)) {
    const key = match[1];
    const value = match[2] ?? match[3] ?? '';
    if (entries.has(key)) duplicates.add(key);
    entries.set(key, value);
  }
  return { path, entries, duplicates };
}

function placeholders(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
}

const locales = Object.fromEntries(LANGS.map((lang) => [lang, parseLocale(lang)]));
const english = locales.en;
const englishKeys = [...english.entries.keys()].sort();
let failed = false;

if (englishKeys.length === 0) {
  console.error('i18n:check failed — no keys found in en.ts');
  process.exit(1);
}

for (const lang of LANGS) {
  const locale = locales[lang];
  const keys = [...locale.entries.keys()];
  const missing = englishKeys.filter((key) => !locale.entries.has(key));
  const extra = keys.filter((key) => !english.entries.has(key));
  const empty = keys.filter((key) => !locale.entries.get(key)?.trim());
  const placeholderMismatch = englishKeys.filter((key) => {
    if (!locale.entries.has(key)) return false;
    return placeholders(locale.entries.get(key)).join('|') !== placeholders(english.entries.get(key)).join('|');
  });

  if (missing.length || extra.length || empty.length || placeholderMismatch.length || locale.duplicates.size) {
    failed = true;
    console.error(`\n${lang.toUpperCase()} (${locale.path})`);
    if (missing.length) console.error(`  missing: ${missing.join(', ')}`);
    if (extra.length) console.error(`  extra: ${extra.join(', ')}`);
    if (empty.length) console.error(`  empty: ${empty.join(', ')}`);
    if (placeholderMismatch.length) console.error(`  placeholder mismatch: ${placeholderMismatch.join(', ')}`);
    if (locale.duplicates.size) console.error(`  duplicate keys: ${[...locale.duplicates].join(', ')}`);
  }
}

if (failed) {
  process.exit(1);
}

const dirs = LANGS.map((lang) => `${lang}:${RTL.has(lang) ? 'rtl' : 'ltr'}`).join(' ');
console.log(`i18n:check OK — ${LANGS.length} locales × ${englishKeys.length} keys (${dirs})`);
