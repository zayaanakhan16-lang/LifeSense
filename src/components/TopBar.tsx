import type { AppMode } from '../types';
import type { Lang } from '../i18n';
import { useI18n } from '../i18n';
import { LogoMark } from './Icons';
import { EmergencyPill, LanguageSwitcher } from './LanguageSwitcher';

export type PageId = 'how' | 'accuracy' | 'settings';

interface TopBarProps {
  lang: Lang;
  onLang: (lang: Lang) => void;
  countryCode: string;
  emergencyNumber: string;
  mode: AppMode;
  onMode: (mode: AppMode) => void;
  onPage: (page: PageId) => void;
}

export function TopBar({ lang, onLang, countryCode, emergencyNumber, mode, onMode, onPage }: TopBarProps) {
  const { t } = useI18n();
  return (
    <header className="pointer-events-auto absolute inset-x-0 top-0 z-40 h-[52px] border-b border-hairline/80 bg-cream/90 backdrop-blur-xl">
      <div className="flex h-full items-center gap-2 px-3 sm:px-4">
        <button
          type="button"
          onClick={() => onPage('how')}
          className="flex shrink-0 items-center gap-2 rounded-xl text-start"
          aria-label={t('nav.howItWorks')}
        >
          <LogoMark size={30} />
          <span className="hidden min-[380px]:block leading-none">
            <span className="block text-[16px] font-extrabold tracking-tight text-navy">LifeSense</span>
            <span className="mt-1 hidden text-[9px] font-medium text-muted md:block">{t('app.tagline')}</span>
          </span>
        </button>

        <nav className="mx-auto hidden items-center gap-4 md:flex" aria-label={t('app.name')}>
          <button type="button" onClick={() => onPage('how')} className="text-[11px] font-semibold text-muted hover:text-navy">
            {t('nav.howItWorks')}
          </button>
          <button type="button" onClick={() => onPage('accuracy')} className="text-[11px] font-semibold text-muted hover:text-navy">
            {t('nav.accuracy')}
          </button>
          <button type="button" onClick={() => onPage('settings')} className="text-[11px] font-semibold text-muted hover:text-navy">
            {t('nav.settings')}
          </button>
        </nav>

        <div className="ms-auto flex items-center gap-1.5">
          <div className="hidden items-center rounded-full border border-hairline bg-white p-0.5 shadow-pill sm:flex" role="group" aria-label={t('mode.label')}>
            <button
              type="button"
              onClick={() => onMode('agency')}
              className={`rounded-full px-2 py-1 text-[9px] font-bold ${mode === 'agency' ? 'bg-navy text-white' : 'text-muted hover:text-navy'}`}
              aria-pressed={mode === 'agency'}
            >
              {t('mode.agency')}
            </button>
            <button
              type="button"
              onClick={() => onMode('sos')}
              className={`rounded-full px-2 py-1 text-[9px] font-bold ${mode === 'sos' ? 'bg-med text-white' : 'text-muted hover:text-navy'}`}
              aria-pressed={mode === 'sos'}
            >
              {t('mode.sos')}
            </button>
          </div>
          <LanguageSwitcher lang={lang} onChange={onLang} />
          <div className="hidden sm:block">
            <EmergencyPill countryCode={countryCode} number={emergencyNumber} />
          </div>
          <div className="sm:hidden">
            <EmergencyPill countryCode={countryCode} number={emergencyNumber} compact />
          </div>
        </div>
      </div>
    </header>
  );
}
