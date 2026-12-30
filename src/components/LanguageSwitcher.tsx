import { useState } from 'react';
import { LANGUAGES, type Lang, useI18n } from '../i18n';
import { ChevronDown, PhoneIcon } from './Icons';
import { dialHref } from '../lib/emergency';

interface LanguageSwitcherProps {
  lang: Lang;
  onChange: (lang: Lang) => void;
}

export function LanguageSwitcher({ lang, onChange }: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const current = LANGUAGES.find((item) => item.code === lang) ?? LANGUAGES[0];
  return (
    <>
      <div className="hidden xl:flex items-center gap-1" aria-label={t('lang.label')}>
        {LANGUAGES.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => onChange(item.code)}
            className={`rounded-full px-2 py-1 text-[10px] font-bold tracking-wide transition-colors ${
              item.code === lang ? 'bg-med text-white' : 'text-muted hover:bg-med-tint hover:text-navy'
            }`}
            aria-pressed={item.code === lang}
            title={item.native}
          >
            {item.code.toUpperCase()}
          </button>
        ))}
      </div>
      <div className="relative xl:hidden">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="ls-pill h-8 min-h-0 px-2.5 text-[11px]"
          aria-expanded={open}
          aria-label={t('lang.label')}
        >
          {current.code.toUpperCase()}
          <ChevronDown size={12} />
        </button>
        {open && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 cursor-default"
              aria-label={t('common.cancel')}
              onClick={() => setOpen(false)}
            />
            <div className="absolute end-0 top-10 z-50 w-44 overflow-hidden rounded-2xl border border-hairline bg-white py-1 shadow-float">
              {LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    onChange(item.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-start text-[12px] ${
                    item.code === lang ? 'bg-med-tint text-navy' : 'text-muted hover:bg-cream'
                  }`}
                >
                  <span>{item.native}</span>
                  <span className="text-[10px] font-bold">{item.code.toUpperCase()}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

interface EmergencyPillProps {
  countryCode: string;
  number: string;
  compact?: boolean;
}

export function EmergencyPill({ countryCode, number, compact = false }: EmergencyPillProps) {
  const { t } = useI18n();
  return (
    <a
      href={dialHref(number)}
      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy px-3 text-white shadow-pill transition-colors hover:bg-navy-700"
      aria-label={t('emergency.call', { number })}
      title={t('emergency.call', { number })}
    >
      <PhoneIcon size={15} />
      {compact ? (
        <span className="text-[11px] font-bold">{countryCode} {number}</span>
      ) : (
        <span className="text-[11px] font-semibold">
          {t('emergency.label')} <span className="opacity-60">·</span>{' '}
          <span className="font-bold">{countryCode} {number}</span>
        </span>
      )}
    </a>
  );
}
