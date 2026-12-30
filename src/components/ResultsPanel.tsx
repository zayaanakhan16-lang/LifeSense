import type { ConditionId, CountryEmergency, RankedFacility, RouteResult, SearchOrigin } from '../types';
import { useI18n } from '../i18n';
import { CrossIcon, ListIcon, CloseIcon, AlertIcon } from './Icons';
import { FacilityCard } from './FacilityCard';
import { FirstAidCard } from './FirstAidCard';

interface ResultsPanelProps {
  open: boolean;
  ranked: RankedFacility[];
  condition: ConditionId;
  selectedId?: string;
  loading: boolean;
  error?: string;
  units: 'km' | 'mi';
  emergency: CountryEmergency;
  origin: SearchOrigin | null;
  route?: RouteResult;
  aiCautions?: string[];
  onToggle: () => void;
  onSelect: (facility: RankedFacility) => void;
  onDirections: (facility: RankedFacility) => void;
  onDetails: (facility: RankedFacility) => void;
  onRetry: () => void;
  getSnapshot: () => string | null;
  onToast: (message: string) => void;
}

export function ResultsPanel(props: ResultsPanelProps) {
  const { t } = useI18n();
  if (!props.open) {
    return (
      <button
        type="button"
        onClick={props.onToggle}
        className="pointer-events-auto absolute end-3 top-[116px] z-30 flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-[11px] font-bold text-navy shadow-float md:end-4 md:top-[60px]"
        aria-expanded={false}
      >
        <ListIcon size={14} />
        {t('results.count', { count: props.ranked.length })}
      </button>
    );
  }

  return (
    <aside
      className="pointer-events-auto absolute end-2 bottom-[80px] z-30 flex max-h-[46vh] w-[calc(100%-1rem)] flex-col overflow-hidden rounded-3xl border border-hairline bg-white/95 shadow-float backdrop-blur-xl ls-slide-up md:bottom-[92px] md:end-4 md:top-[60px] md:max-h-none md:w-[300px]"
      aria-label={t('results.title')}
    >
      <div className="flex items-center justify-between gap-2 border-b border-hairline px-3 py-2.5">
        <div className="flex items-center gap-1.5 text-[12px] font-extrabold text-navy">
          <CrossIcon size={13} className="text-med" />
          {t('results.count', { count: props.ranked.length })}
        </div>
        <div className="flex items-center gap-1">
          {props.origin && <span className="max-w-[130px] truncate text-[9px] font-medium text-muted">{props.origin.label}</span>}
          <button
            type="button"
            onClick={props.onToggle}
            className="rounded-full p-1.5 text-muted hover:bg-cream"
            aria-label={t('results.close')}
          >
            <CloseIcon size={15} />
          </button>
        </div>
      </div>

      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-2.5">
        {props.aiCautions && props.aiCautions.length > 0 && (
          <div className="rounded-xl border border-med/20 bg-med-tint/60 px-2 py-1.5 text-[8.5px] leading-snug text-navy">
            <span className="me-1 rounded-full bg-white px-1 py-0.5 text-[7px] font-extrabold text-med">{t('ai.assisted')}</span>
            {props.aiCautions.join(' · ')}
          </div>
        )}
        {props.loading && (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((item) => (
              <div key={item} className="animate-pulse rounded-2xl border border-hairline bg-white p-3">
                <div className="h-2.5 w-20 rounded bg-cream" />
                <div className="mt-2 h-3 w-44 rounded bg-cream" />
                <div className="mt-2 h-2 w-28 rounded bg-cream" />
              </div>
            ))}
            <p className="px-1 pt-1 text-[10px] text-muted">{t('results.loading')}</p>
          </div>
        )}

        {!props.loading && props.error && (
          <div className="rounded-2xl border border-dashed border-warn/50 bg-[#FFF7ED] p-3 text-[11px] text-warn">
            <div className="mb-1 flex items-center gap-1 font-bold"><AlertIcon size={13} />{props.error}</div>
            <button type="button" onClick={props.onRetry} className="mt-1 rounded-full bg-white px-3 py-1 text-[10px] font-bold text-navy shadow-pill">
              {t('common.retry')}
            </button>
          </div>
        )}

        {!props.loading && !props.error && props.ranked.length === 0 && (
          <div className="rounded-2xl border border-hairline bg-cream/60 p-3">
            <p className="text-[12px] font-bold text-navy">{t('results.emptyTitle')}</p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted">{t('results.emptyBody')}</p>
          </div>
        )}

        {!props.loading && props.ranked.map((facility) => (
          <FacilityCard
            key={facility.id}
            facility={facility}
            condition={props.condition}
            selected={props.selectedId === facility.id}
            units={props.units}
            emergencyNumber={props.emergency.general}
            onSelect={() => props.onSelect(facility)}
            onDirections={() => props.onDirections(facility)}
            onDetails={() => props.onDetails(facility)}
          />
        ))}

        {props.ranked.length > 0 && (
          <FirstAidCard
            condition={props.condition}
            origin={props.origin}
            ranked={props.ranked}
            emergency={props.emergency}
            route={props.route}
            getSnapshot={props.getSnapshot}
            onToast={props.onToast}
          />
        )}
      </div>
    </aside>
  );
}
