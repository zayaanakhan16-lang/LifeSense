import type { HazardCheck } from '../types';
import { useI18n } from '../i18n';
import { DirectionsIcon, HospitalIcon, PhoneIcon } from './Icons';

interface BottomCtaProps {
  bestName?: string;
  loading: boolean;
  hasResults: boolean;
  emergencyNumber: string;
  onFind: () => void;
  onNavigate: () => void;
  onEmergency: () => void;
  hidden: boolean;
  trafficDelayMin?: number;
  trafficModeled?: boolean;
  hazard?: HazardCheck;
}

export function BottomCta({ bestName, loading, hasResults, emergencyNumber, onFind, onNavigate, onEmergency, hidden, trafficDelayMin, trafficModeled, hazard }: BottomCtaProps) {
  const { t } = useI18n();
  if (hidden) return null;
  const label = loading
    ? t('cta.finding')
    : bestName
      ? t('cta.navigate', { name: bestName })
      : t('cta.find');
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-4 z-30 flex flex-col items-center gap-1 px-3 sm:bottom-5">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={bestName ? onNavigate : onFind}
          disabled={loading}
          className="flex h-12 max-w-[78vw] items-center gap-2 rounded-full bg-med px-5 text-[12px] font-bold text-white shadow-[0_10px_30px_rgba(20,120,232,0.38)] transition-colors hover:bg-med-hover disabled:opacity-70"
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : bestName ? (
            <DirectionsIcon size={18} />
          ) : (
            <HospitalIcon size={18} />
          )}
          <span className="truncate">{label}</span>
        </button>
        <button
          type="button"
          onClick={onEmergency}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-hairline bg-white text-navy shadow-pill hover:bg-cream"
          aria-label={t('cta.callEmergency', { number: emergencyNumber })}
          title={t('cta.callEmergency', { number: emergencyNumber })}
        >
          <PhoneIcon size={18} />
        </button>
        {hasResults && <span className="sr-only">{emergencyNumber}</span>}
      </div>
      {(trafficDelayMin !== undefined || hazard) && (
        <div className="flex items-center gap-1">
          {trafficDelayMin !== undefined && (
            <span className={`rounded-full border border-hairline bg-white/95 px-2 py-0.5 text-[8px] font-bold shadow-pill ${
              trafficDelayMin >= 4 ? 'text-[#B42318]' : trafficDelayMin >= 1 ? 'text-[#B54708]' : 'text-success'
            }`}>
              {trafficDelayMin >= 1 ? t('traffic.delay', { min: Math.round(trafficDelayMin) }) : t('traffic.free')}
              {' · '}
              {trafficModeled ? t('traffic.modeled') : t('traffic.live')}
            </span>
          )}
          {hazard && (
            <span className={`rounded-full border border-hairline bg-white/95 px-2 py-0.5 text-[8px] font-bold shadow-pill ${
              hazard.status === 'risk' ? 'text-warn' : hazard.status === 'clear' ? 'text-success' : 'text-muted'
            }`}>
              {hazard.status === 'risk' ? t('hazard.risk') : hazard.status === 'clear' ? t('hazard.clear') : t('hazard.unavailable')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
