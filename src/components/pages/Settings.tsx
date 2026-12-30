import { useRef } from 'react';
import type { AppSettings } from '../../types';
import { LANGUAGES, type Lang, useI18n } from '../../i18n';
import { PageShell } from '../PageShell';
import { sessionCostGuard } from '../../lib/costGuard';
import { GROQ_API_KEY, hasGoogleKey } from '../../lib/config';
import { CheckIcon, DownloadIcon, InfoIcon, ShieldIcon } from '../Icons';

interface SettingsPageProps {
  lang: Lang;
  settings: AppSettings;
  onBack: () => void;
  onLang: (lang: Lang) => void;
  onChange: (settings: AppSettings) => void;
  onReset: () => void;
  onToast: (message: string) => void;
}

export function SettingsPage(props: SettingsPageProps) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const snapshot = sessionCostGuard.snapshot();

  const exportSettings = () => {
    const blob = new Blob([JSON.stringify(props.settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'lifesense-settings.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importSettings = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<AppSettings>;
      const validUnits = parsed.units === 'mi' ? 'mi' : 'km';
      const radius = [5, 10, 20, 50].includes(Number(parsed.radiusKm)) ? Number(parsed.radiusKm) : 10;
      const next: AppSettings = {
        lang: typeof parsed.lang === 'string' ? parsed.lang : props.settings.lang,
        units: validUnits,
        radiusKm: radius,
        groqKey: typeof parsed.groqKey === 'string' ? parsed.groqKey : props.settings.groqKey,
      };
      props.onChange(next);
      props.onToast(t('pages.settings.imported'));
    } catch {
      props.onToast(t('pages.settings.invalid'));
    }
  };

  return (
    <PageShell title={t('pages.settings.title')} onBack={props.onBack}>
      <h2 className="text-[24px] font-extrabold tracking-tight text-navy">{t('pages.settings.title')}</h2>
      <p className="mt-1 text-[11px] text-muted">{t('app.tagline')}</p>

      <div className="mt-4 space-y-3">
        <section className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{t('pages.settings.language')}</h3>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => props.onLang(item.code)}
                className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-[11px] font-bold ${
                  item.code === props.lang ? 'border-med bg-med text-white' : 'border-hairline bg-white text-navy hover:bg-cream'
                }`}
                aria-pressed={item.code === props.lang}
              >
                <span>{item.native}</span>
                <span className={`text-[9px] ${item.code === props.lang ? 'text-white/70' : 'text-muted'}`}>{item.code.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <section className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{t('pages.settings.units')}</h3>
            <div className="mt-2 flex rounded-full bg-cream p-1">
              {(['km', 'mi'] as const).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => props.onChange({ ...props.settings, units: unit })}
                  className={`flex-1 rounded-full px-3 py-1.5 text-[11px] font-bold ${
                    props.settings.units === unit ? 'bg-white text-navy shadow-pill' : 'text-muted'
                  }`}
                >
                  {unit === 'km' ? t('pages.settings.unitsKm') : t('pages.settings.unitsMi')}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{t('pages.settings.radius')}</h3>
            <div className="mt-2 flex gap-1.5">
              {[5, 10, 20, 50].map((radius) => (
                <button
                  key={radius}
                  type="button"
                  onClick={() => props.onChange({ ...props.settings, radiusKm: radius })}
                  className={`flex-1 rounded-full border px-2 py-1.5 text-[10px] font-bold ${
                    props.settings.radiusKm === radius ? 'border-med bg-med text-white' : 'border-hairline bg-white text-navy hover:bg-cream'
                  }`}
                >
                  {radius} {t('units.km')}
                </button>
              ))}
            </div>
          </section>
        </div>

        <section className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{t('pages.settings.keys')}</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl bg-cream/60 p-3">
              <div>
                <div className="text-[11px] font-bold text-navy">Google Places + Routes</div>
                <div className="text-[9px] text-muted">VITE_GOOGLE_MAPS_API_KEY</div>
              </div>
              <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${hasGoogleKey() ? 'bg-med-tint text-med' : 'bg-white text-muted'}`}>
                {hasGoogleKey() ? t('common.configured') : t('common.notConfigured')}
              </span>
            </div>
            <div className="rounded-2xl bg-cream/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-navy">Groq AI</div>
                  <div className="text-[9px] text-muted">{t('pages.settings.groqKeyHint')}</div>
                </div>
                <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${props.settings.groqKey || GROQ_API_KEY ? 'bg-med-tint text-med' : 'bg-white text-muted'}`}>
                  {props.settings.groqKey || GROQ_API_KEY ? t('common.configured') : t('common.notConfigured')}
                </span>
              </div>
              <input
                type="password"
                value={props.settings.groqKey ?? ''}
                onChange={(event) => props.onChange({ ...props.settings, groqKey: event.target.value })}
                placeholder={t('pages.settings.groqKeyPlaceholder')}
                className="mt-2 h-9 w-full rounded-full border border-hairline bg-white px-3 text-[10px] font-medium text-navy outline-none placeholder:text-muted/70 focus:border-med/50"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-[9px] leading-relaxed text-muted">
            <InfoIcon size={11} className="mt-0.5 shrink-0 text-med" />
            {t('pages.settings.keysNote')}
          </p>
        </section>

        <section className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{t('pages.settings.costGuard')}</h3>
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {Object.entries(snapshot).map(([kind, value]) => (
              <div key={kind} className="rounded-xl bg-cream/60 p-2">
                <div className="text-[8px] font-bold uppercase tracking-wide text-muted">{t(`cost.${kind}` as never)}</div>
                <div className="mt-0.5 text-[11px] font-extrabold text-navy">{value.used}/{value.limit}</div>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-white">
                  <div className={`h-full ${value.ratio >= 0.8 ? 'bg-warn' : 'bg-med'}`} style={{ width: `${Math.min(100, value.ratio * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[9px] leading-relaxed text-muted">{t('pages.settings.costGuardNote')}</p>
        </section>

        <section className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted">{t('pages.settings.privacy')}</h3>
          <p className="mt-1.5 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
            <ShieldIcon size={13} className="mt-0.5 shrink-0 text-med" />
            {t('pages.settings.privacyNote')}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button type="button" onClick={exportSettings} className="flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-[10px] font-bold text-navy hover:bg-cream">
              <DownloadIcon size={12} />
              {t('pages.settings.export')}
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-[10px] font-bold text-navy hover:bg-cream">
              <CheckIcon size={12} />
              {t('pages.settings.import')}
            </button>
            <button
              type="button"
              onClick={() => {
                props.onReset();
                props.onToast(t('pages.settings.resetDone'));
              }}
              className="flex h-9 items-center gap-1.5 rounded-full border border-warn/40 bg-[#FFF7ED] px-3 text-[10px] font-bold text-warn hover:bg-[#FFEDD5]"
            >
              {t('pages.settings.reset')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(event) => {
                void importSettings(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </div>
        </section>
      </div>
    </PageShell>
  );
}
