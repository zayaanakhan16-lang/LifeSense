import { useState } from 'react';
import type { DataProvider, HazardCheck, RouteProvider } from '../types';
import { useI18n } from '../i18n';
import { ChevronDown, ExternalIcon, InfoIcon } from './Icons';

interface DataStatusPillProps {
  provider: DataProvider;
  routeProvider: RouteProvider;
  modeled: boolean;
  warnings: string[];
  hazard?: HazardCheck;
  onAccuracy: () => void;
}

export function DataStatusPill(props: DataStatusPillProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const providerLabel = props.provider === 'google' ? t('status.sourceGoogleShort') : t('status.sourceOsmShort');
  const etaLabel = props.modeled ? t('status.liveOsm') : t('status.liveGoogle');
  const etaShort = props.modeled ? t('status.etaModeledShort') : t('status.etaGoogleShort');
  const hazardLabel = !props.hazard ? t('hazard.checking') : props.hazard.status === 'risk' ? t('hazard.risk') : props.hazard.status === 'clear' ? t('hazard.clear') : t('hazard.unavailable');
  return (
    <div className="pointer-events-auto absolute bottom-8 end-3 z-30 sm:bottom-9 sm:end-4">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex h-8 max-w-[calc(100vw-24px)] sm:max-w-[380px] items-center gap-1.5 rounded-full border border-hairline bg-white/92 px-2.5 text-[9px] font-semibold text-muted shadow-pill backdrop-blur-xl hover:bg-white"
        aria-expanded={open}
        aria-label={t('status.expand')}
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
        <span className="shrink-0 font-bold text-navy">{providerLabel}</span>
        <span className="shrink-0 text-hairline">|</span>
        <span className="hidden sm:inline">{etaLabel}</span><span className="sm:hidden">{etaShort}</span>
        <span className="shrink-0 text-hairline">|</span>
        <span className={`truncate ${props.hazard?.status === 'risk' ? 'text-warn' : ''}`}>{hazardLabel}</span>
        <ChevronDown size={11} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <button type="button" className="fixed inset-0 z-40 cursor-default" aria-label={t('common.cancel')} onClick={() => setOpen(false)} />
          <div className="absolute bottom-10 end-0 z-50 w-72 rounded-2xl border border-hairline bg-white p-3 text-[10px] leading-relaxed text-muted shadow-float ls-fade-in">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-navy">
              <InfoIcon size={13} className="text-med" />
              {t('status.expand')}
            </div>
            <p>
              <span className="font-bold text-navy">{providerLabel}</span>
              {props.provider === 'google' ? ` · ${t('footer.sourceGoogle')}` : ` · ${t('footer.sourceOsm')}`}
            </p>
            <p className="mt-1">
              <span className="font-bold text-navy">{props.routeProvider === 'google' ? 'Google Routes' : 'OSRM'}</span>
              {' · '}
              {props.modeled ? t('status.liveOsm') : t('status.liveGoogle')}
            </p>
            <p className="mt-1">
              <span className="font-bold text-navy">Sentinel-1 / Sentinel-2</span>
              {' · '}
              {hazardLabel}
            </p>
            {props.hazard && (
              <p className="mt-1 rounded-lg bg-cream/70 p-1.5 text-[9px] leading-relaxed text-muted">
                {hazardLabel}
                {props.hazard.sentinelSceneId ? ` · scene ${props.hazard.sentinelSceneId.slice(0, 28)}` : ''}
              </p>
            )}
            <p className="mt-1.5 rounded-lg bg-cream/70 p-1.5 text-[9px] text-warn">{t('pages.accuracy.noClaims')}</p>
            {props.provider === 'google' && <p className="mt-1.5 text-[8px]">Powered by Google. Google attribution required.</p>}
            {props.warnings.length > 0 && (
              <p className="mt-1.5 text-[8.5px] text-muted">{props.warnings.join(' · ')}</p>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                props.onAccuracy();
              }}
              className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-med hover:underline"
            >
              {t('nav.accuracy')}
              <ExternalIcon size={11} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
