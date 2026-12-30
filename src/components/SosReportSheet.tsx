import { useMemo, useState } from 'react';
import type { ConditionId, CountryEmergency, RankedFacility, RouteProvider, RouteResult, SearchOrigin } from '../types';
import { useI18n } from '../i18n';
import { createSosReport, buildSosSummary, sosShareLink, type SosReport } from '../lib/sos';
import { shareOrCopy } from '../lib/share';
import { exportSummaryPdf } from '../lib/pdf';
import { CloseIcon, DownloadIcon, PhoneIcon, ShareIcon } from './Icons';

interface SosReportSheetProps {
  open: boolean;
  origin: SearchOrigin | null;
  condition: ConditionId;
  symptoms: string;
  best?: RankedFacility;
  emergency: CountryEmergency;
  routeProvider: RouteProvider;
  route?: RouteResult;
  getSnapshot: () => string | null;
  onClose: () => void;
  onSubmit: (report: SosReport) => void;
  onToast: (message: string) => void;
  onOpenAgency: () => void;
}

export function SosReportSheet(props: SosReportSheetProps) {
  const { t } = useI18n();
  const [reporter, setReporter] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState<SosReport | null>(null);
  const report = useMemo(() => {
    if (!props.origin) return null;
    return createSosReport({
      condition: props.condition,
      symptoms: props.symptoms,
      address: props.origin.label,
      location: { lat: props.origin.lat, lng: props.origin.lng },
      emergencyNumber: props.emergency.general,
      reporter,
      notes,
      bestHospitalId: props.best?.id,
      bestHospitalName: props.best?.name,
      bestHospitalPhone: props.best?.phone,
      bestHospitalEvidence: props.best?.evidence,
      bestHospitalLocation: props.best?.location,
      ambulanceNumber: props.emergency.ambulance,
      etaMin: props.best?.etaMin,
      distanceKm: props.best?.distanceKm,
      etaSource: props.routeProvider,
    });
  }, [props.origin, props.condition, props.symptoms, props.emergency.general, reporter, notes, props.best, props.routeProvider]);

  if (!props.open) return null;

  const summary = submitted ? buildSosSummary(submitted) : report ? buildSosSummary(report) : '';
  const link = submitted ? sosShareLink(submitted) : '';

  const submit = () => {
    if (!report) {
      props.onToast(t('sos.needLocation'));
      return;
    }
    props.onSubmit(report);
    setSubmitted(report);
    props.onToast(t('sos.submitted'));
  };

  return (
    <div className="pointer-events-auto absolute inset-x-2 top-[116px] z-50 mx-auto max-h-[calc(100vh-140px)] w-[min(94vw,430px)] overflow-y-auto rounded-3xl border border-hairline bg-white/97 p-3 shadow-float backdrop-blur-xl ls-slide-up md:end-4 md:left-auto md:top-[60px]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-extrabold text-navy">{submitted ? t('sos.submittedTitle') : t('sos.title')}</h2>
          <p className="text-[8.5px] text-muted">{t('sos.subtitle')}</p>
        </div>
        <button type="button" onClick={props.onClose} className="rounded-full p-1.5 text-muted hover:bg-cream" aria-label={t('common.cancel')}>
          <CloseIcon size={15} />
        </button>
      </div>

      {!submitted ? (
        <>
          {!props.origin && <p className="mt-2 rounded-xl border border-warn/40 bg-[#FFF7ED] p-2 text-[9px] text-warn">{t('sos.needLocation')}</p>}
          <label className="mt-2 block text-[9px] font-bold text-navy">
            {t('sos.reporter')}
            <input value={reporter} onChange={(event) => setReporter(event.target.value)} placeholder={t('sos.optional')} className="mt-1 h-9 w-full rounded-full border border-hairline bg-white px-3 text-[10px] font-medium text-navy outline-none" />
          </label>
          <label className="mt-2 block text-[9px] font-bold text-navy">
            {t('sos.notes')}
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} placeholder={t('sos.notesPlaceholder')} className="mt-1 w-full rounded-xl border border-hairline bg-white p-2 text-[10px] font-medium text-navy outline-none" />
          </label>
          <div className="mt-2 rounded-xl bg-cream/60 p-2">
            <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap break-words text-[8px] leading-relaxed text-muted">{summary.slice(0, 1100)}</pre>
          </div>
          <button type="button" onClick={submit} disabled={!props.origin} className="mt-2 flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-med text-[11px] font-bold text-white hover:bg-med-hover disabled:opacity-60">
            <ShareIcon size={13} />
            {t('sos.submit')}
          </button>
          <p className="mt-1 text-center text-[7.5px] text-muted">{t('sos.localNote')}</p>
        </>
      ) : (
        <>
          <div className="mt-2 rounded-xl border border-success/30 bg-[#ECFDF3] p-2 text-[9px] leading-relaxed text-success">{t('sos.submittedBody')}</div>
          <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-cream/60 p-2 text-[8px] leading-relaxed text-muted">{summary}</pre>
          <div className="mt-2 flex justify-center rounded-xl bg-white p-2">
            <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(link)}`} alt={t('sos.qr')} width={150} height={150} />
          </div>
          <input readOnly value={link} className="mt-1 h-8 w-full rounded-full border border-hairline bg-cream/40 px-2 text-[7px] text-muted" aria-label={t('sos.shareLink')} />
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => void shareOrCopy(summary)} className="flex h-10 items-center justify-center gap-1 rounded-full bg-navy text-[9px] font-bold text-white">
              <ShareIcon size={11} /> {t('sos.share')}
            </button>
            <a href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noreferrer" className="flex h-10 items-center justify-center gap-1 rounded-full border border-success/30 bg-white text-[9px] font-bold text-success">
              WhatsApp
            </a>
            <a href={`sms:?&body=${encodeURIComponent(summary)}`} className="flex h-10 items-center justify-center gap-1 rounded-full border border-hairline bg-white text-[9px] font-bold text-navy">
              SMS
            </a>
            <a href={`mailto:?subject=${encodeURIComponent('LifeSense SOS')}&body=${encodeURIComponent(summary)}`} className="flex h-10 items-center justify-center gap-1 rounded-full border border-hairline bg-white text-[9px] font-bold text-navy">
              Email
            </a>
            <button type="button" onClick={() => void shareOrCopy(link)} className="flex h-10 items-center justify-center gap-1 rounded-full border border-med/30 bg-med-tint text-[9px] font-bold text-med">
              {t('sos.liveLocation')}
            </button>
            <button type="button" onClick={() => {
              if (!props.origin) return;
              void exportSummaryPdf({
                origin: props.origin,
                condition: props.condition,
                emergency: props.emergency,
                ranked: props.best ? [props.best] : [],
                firstAid: '',
                route: props.route,
                mapSnapshot: props.getSnapshot() ?? undefined,
              });
            }} className="flex h-10 items-center justify-center gap-1 rounded-full border border-hairline bg-white text-[9px] font-bold text-navy">
              <DownloadIcon size={11} /> PDF
            </button>
          </div>
          <div className="mt-2 flex gap-1.5">
            <a href={`tel:${submitted.emergencyNumber.replace(/[^\d+]/g, '')}`} className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-med text-[9px] font-bold text-white">
              <PhoneIcon size={11} /> {t('cta.callEmergency', { number: submitted.emergencyNumber })}
            </a>
            <button type="button" onClick={props.onOpenAgency} className="flex h-10 items-center justify-center rounded-full border border-hairline bg-white px-3 text-[9px] font-bold text-navy">
              {t('sos.openAgency')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
