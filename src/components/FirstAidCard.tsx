import { useState } from 'react';
import type { ConditionId, CountryEmergency, RankedFacility, RouteResult, SearchOrigin } from '../types';
import { useI18n } from '../i18n';
import { FIRST_AID_KEY, FIRST_AID_SOURCES } from '../data/firstaid';
import { exportSummaryPdf } from '../lib/pdf';
import { buildShareText, shareOrCopy } from '../lib/share';
import { DownloadIcon, DropletIcon, ShareIcon, ShieldIcon } from './Icons';

interface FirstAidCardProps {
  condition: ConditionId;
  origin: SearchOrigin | null;
  ranked: RankedFacility[];
  emergency: CountryEmergency;
  route?: RouteResult;
  getSnapshot: () => string | null;
  onToast: (message: string) => void;
}

export function FirstAidCard(props: FirstAidCardProps) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const best = props.ranked.find((facility) => facility.rank === 'best') ?? props.ranked[0];

  const share = async () => {
    if (!props.origin) return;
    const text = buildShareText({
      origin: props.origin,
      conditionLabel: t(`condition.${props.condition}` as never),
      best,
      emergency: props.emergency,
    });
    const result = await shareOrCopy(text);
    props.onToast(result === 'failed' ? t('toast.shareFailed') : t('toast.shareCopied'));
  };

  const download = async () => {
    if (!props.origin) return;
    setBusy(true);
    try {
      await exportSummaryPdf({
        origin: props.origin,
        condition: props.condition,
        emergency: props.emergency,
        ranked: props.ranked,
        firstAid: t(FIRST_AID_KEY[props.condition]),
        route: props.route,
        mapSnapshot: props.getSnapshot() ?? undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="group rounded-2xl border border-hairline bg-white p-2.5 shadow-pill">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-bold text-navy">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-med-tint text-med">
          <ShieldIcon size={13} />
        </span>
        {t('firstAid.title')}
        <span className="ms-auto text-muted transition-transform group-open:rotate-180">+</span>
      </summary>
      <div className="mt-2 space-y-2">
        <p className="text-[11px] leading-relaxed text-navy">{t(FIRST_AID_KEY[props.condition])}</p>
        <p className="rounded-xl bg-[#FFF8E6] p-2 text-[9px] leading-relaxed text-warn">{t('firstAid.disclaimer')}</p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={share}
            className="flex h-8 items-center gap-1 rounded-full border border-hairline bg-white px-2.5 text-[10px] font-bold text-navy hover:bg-cream"
          >
            <ShareIcon size={12} />
            {t('firstAid.share')}
          </button>
          <button
            type="button"
            onClick={download}
            disabled={busy}
            className="flex h-8 items-center gap-1 rounded-full bg-navy px-2.5 text-[10px] font-bold text-white hover:bg-navy-700 disabled:opacity-60"
          >
            <DownloadIcon size={12} />
            {busy ? t('pdf.loading') : t('firstAid.pdf')}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[9px] text-muted">
          <DropletIcon size={10} className="text-med" />
          {FIRST_AID_SOURCES.map((source) => (
            <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="underline decoration-hairline underline-offset-2 hover:text-navy">
              {source.label}
            </a>
          ))}
        </div>
      </div>
    </details>
  );
}
