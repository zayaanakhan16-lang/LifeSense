import type { ConditionId, RankedFacility } from '../types';
import { capabilityLabel } from '../data/capabilities';
import { useI18n } from '../i18n';
import { dialHref } from '../lib/emergency';
import { formatDistance } from '../lib/geo';
import { triage } from '../lib/triage';
import { AlertIcon, ClockIcon, DirectionsIcon, PhoneIcon, StarIcon } from './Icons';
import { FacilityPhoto } from './FacilityPhoto';
import { trafficDelayLevel, trafficDelayMinutes } from '../lib/traffic';
import type { EvidenceBadge } from '../types';

const EVIDENCE_STYLE: Record<EvidenceBadge, string> = {
  OSM_DOCUMENTED: 'border-med/30 bg-med-tint text-med',
  GOOGLE_PHONE_VERIFIED: 'border-med/40 bg-white text-med',
  NAME_INFERRED: 'border-hairline bg-cream text-navy',
  UNVERIFIED: 'border-hairline bg-[#F4F3EF] text-muted',
};

interface FacilityCardProps {
  facility: RankedFacility;
  condition: ConditionId;
  selected: boolean;
  units: 'km' | 'mi';
  emergencyNumber: string;
  onSelect: () => void;
  onDirections: () => void;
  onDetails: () => void;
}

export function FacilityCard(props: FacilityCardProps) {
  const { lang, t } = useI18n();
  const facility = props.facility;
  const rankLabel = facility.rank === 'best' ? t('facility.best') : facility.rank === 'backup' ? t('facility.backup') : facility.rank === 'nearest' ? t('facility.nearest') : null;
  const rankClass = facility.rank === 'best'
    ? 'bg-med text-white'
    : facility.rank === 'backup'
      ? 'bg-navy text-white'
      : 'border border-navy/30 bg-white text-navy';
  return (
    <article
      className={`rounded-2xl border bg-white p-2.5 transition-shadow ${
        props.selected ? 'border-med/60 shadow-[0_0_0_3px_rgba(20,120,232,0.14)]' : 'border-hairline shadow-pill'
      }`}
      onClick={props.onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 gap-2">
          <FacilityPhoto facility={facility} className="mt-0.5 h-14 w-14 shrink-0 rounded-xl border border-hairline" />
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-1">
              {rankLabel && (
                <span className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[8px] font-extrabold tracking-wide ${rankClass}`}>
                  {facility.rank === 'best' && <StarIcon size={9} />}
                  {rankLabel}
                </span>
              )}
              <span className={`rounded-full border px-1.5 py-0.5 text-[8px] font-bold tracking-wide ${EVIDENCE_STYLE[facility.evidence]}`}>
                {t(`evidence.${facility.evidence}` as never)}
              </span>
            </div>
            <h3 className="line-clamp-2 text-[12.5px] font-bold leading-snug text-navy">{facility.name}</h3>
          </div>
        </div>
        <div className="shrink-0 text-end">
          <div className="text-[15px] font-extrabold leading-none text-navy">{Math.round(facility.etaMin)}<span className="ms-0.5 text-[9px] font-bold text-muted">{t('units.min')}</span></div>
          <div className="mt-1 text-[9px] font-semibold text-muted">{formatDistance(facility.distanceKm ?? 0, props.units)}</div>
        </div>
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1">
        {facility.capabilities.slice(0, 3).map((capability) => (
          <span key={capability} className="rounded-full bg-cream px-1.5 py-0.5 text-[8.5px] font-semibold text-muted">
            {capabilityLabel(capability, lang)}
          </span>
        ))}
        {facility.capabilities.length > 3 && (
          <span className="rounded-full bg-cream px-1.5 py-0.5 text-[8.5px] font-semibold text-muted">+{facility.capabilities.length - 3}</span>
        )}
        {facility.capabilities.length === 0 && (
          <span className="rounded-full bg-[#F4F3EF] px-1.5 py-0.5 text-[8.5px] font-semibold text-muted">{t('evidence.UNVERIFIED')}</span>
        )}
      </div>

      {facility.aiReason && (
        <div className="mt-1.5 rounded-lg border border-med/15 bg-med-tint/60 px-1.5 py-1 text-[8.5px] leading-snug text-navy">
          <span className="me-1 rounded-full bg-white px-1 py-0.5 text-[7px] font-extrabold tracking-wide text-med">{t('ai.assisted')}</span>
          {facility.aiReason}
        </div>
      )}
      {facility.route && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <span className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold ${
            trafficDelayLevel(facility.route) === 'heavy' ? 'bg-[#FEE4E2] text-[#B42318]'
              : trafficDelayLevel(facility.route) === 'slow' ? 'bg-[#FEF0C7] text-[#B54708]'
                : 'bg-[#D1FADF] text-success'
          }`}>
            {trafficDelayMinutes(facility.route) >= 1
              ? t('traffic.delay', { min: Math.round(trafficDelayMinutes(facility.route)) })
              : t('traffic.free')}
          </span>
          <span className="text-[8px] font-medium text-muted">
            {facility.route.provider === 'google' ? t('traffic.live') : t('traffic.modeled')}
          </span>
        </div>
      )}
      <div className="mt-1.5 flex items-center gap-2 text-[9px] font-medium text-muted">
        {facility.openNow === true ? (
          <span className="inline-flex items-center gap-1 text-success"><span className="h-1 w-1 rounded-full bg-success" />{t('facility.openNow')}</span>
        ) : (
          <span className="inline-flex items-center gap-1"><ClockIcon size={10} />{t('facility.closed')}</span>
        )}
        {facility.documentedEmergency && (
          <span className="inline-flex items-center gap-1 text-med"><span className="h-1 w-1 rounded-full bg-med" />{t('facility.emergencyDept')}</span>
        )}
      </div>

      {facility.rank !== 'other' && facility.warning === 'missing-capability' && (
        <div className="mt-1.5 flex items-start gap-1 rounded-lg border border-dashed border-warn/60 bg-[#FFF7ED] px-1.5 py-1 text-[9px] font-semibold leading-snug text-warn">
          <AlertIcon size={11} className="mt-0.5 shrink-0" />
          <span>
            {t('warning.noCapability', {
              capability: capabilityLabel(triage(props.condition).primary, lang),
              condition: t(`condition.${props.condition}` as never),
            })}
          </span>
        </div>
      )}

      <div className="mt-2 flex items-center gap-1">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            props.onDirections();
          }}
          className="flex h-8 flex-1 items-center justify-center gap-1 rounded-full bg-med px-2 text-[10px] font-bold text-white hover:bg-med-hover"
        >
          <DirectionsIcon size={12} />
          {t('facility.directions')}
        </button>
        {facility.phone ? (
          <a
            href={dialHref(facility.phone)}
            onClick={(event) => event.stopPropagation()}
            className="flex h-8 items-center justify-center gap-1 rounded-full border border-med/30 bg-white px-2.5 text-[10px] font-bold text-med hover:bg-med-tint"
          >
            <PhoneIcon size={12} />
            {t('facility.call')}
          </a>
        ) : (
          <a
            href={dialHref(props.emergencyNumber)}
            onClick={(event) => event.stopPropagation()}
            className="flex h-8 items-center justify-center gap-1 rounded-full border border-hairline bg-white px-2.5 text-[10px] font-bold text-navy hover:bg-cream"
            title={t('facility.noPhone')}
          >
            <PhoneIcon size={12} />
            {props.emergencyNumber}
          </a>
        )}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            props.onDetails();
          }}
          className="flex h-8 items-center justify-center rounded-full px-2 text-[10px] font-bold text-muted hover:bg-cream"
        >
          {t('facility.details')}
        </button>
      </div>
      {!facility.phone && (
        <p className="mt-1 text-[8.5px] leading-snug text-muted">{t('facility.noPhone')}</p>
      )}
    </article>
  );
}
