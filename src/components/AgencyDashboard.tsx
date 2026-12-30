import { useMemo, useState } from 'react';
import type { Facility, HazardCheck, LatLng } from '../types';
import { useI18n } from '../i18n';
import { computeCoverage, topCapabilities } from '../lib/coverage';
import { capabilityLabel } from '../data/capabilities';
import { buildSosSummary, decodeSos, type SosReport, type SosStatus } from '../lib/sos';
import { dialHref } from '../lib/emergency';
import { formatDistance } from '../lib/geo';
import { AlertIcon, AmbulanceIcon, ChevronDown, CrossIcon, DirectionsIcon, ExternalIcon, HazardIcon, ListIcon, PhoneIcon, ShieldIcon, ShareIcon } from './Icons';

interface AgencyDashboardProps {
  center: LatLng;
  radiusKm: number;
  facilities: Facility[];
  ambulances: Facility[];
  hazard?: HazardCheck;
  queue: SosReport[];
  selectedSosId?: string;
  onSelectSos: (id: string) => void;
  onStatus: (id: string, status: SosStatus) => void;
  onNavigateSos: (report: SosReport) => void;
  onImportSos: (report: SosReport) => void;
  onShare: (report: SosReport) => void;
  onMonitor: () => void;
  onAccuracy: () => void;
  onToast: (message: string) => void;
}

type AgencyTab = 'coverage' | 'sos' | 'dispatch';

export function AgencyDashboard(props: AgencyDashboardProps) {
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<AgencyTab>('coverage');
  const [code, setCode] = useState('');
  const selected = props.queue.find((report) => report.id === props.selectedSosId) ?? props.queue[0];
  const coverage = useMemo(
    () => computeCoverage(props.facilities, props.center, props.radiusKm, 3),
    [props.facilities, props.center, props.radiusKm],
  );
  const capabilities = topCapabilities(coverage);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto absolute end-3 top-[116px] z-30 flex h-10 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-[10px] font-bold text-navy shadow-float md:end-4 md:top-[60px]"
        aria-expanded={false}
      >
        <ShieldIcon size={14} />
        {t('agency.title')}
        <span className="rounded-full bg-navy px-1.5 py-0.5 text-[8px] text-white">{props.queue.length}</span>
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto absolute end-2 top-[116px] z-30 flex max-h-[calc(100vh-220px)] w-[calc(100%-1rem)] flex-col overflow-hidden rounded-3xl border border-hairline bg-white/95 shadow-float backdrop-blur-xl ls-slide-up md:end-4 md:top-[60px] md:max-h-[calc(100vh-150px)] md:w-[340px]" aria-label={t('agency.title')}>
      <div className="flex items-center justify-between gap-2 border-b border-hairline bg-navy px-3 py-2.5 text-white">
        <div className="flex items-center gap-1.5 text-[12px] font-extrabold">
          <ShieldIcon size={14} className="text-gold" />
          {t('agency.title')}
          <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[8px] font-bold">{props.queue.length} SOS</span>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 text-white/80 hover:bg-white/10" aria-label={t('agency.close')}>
          <ChevronDown size={15} />
        </button>
      </div>

      <div className="flex gap-0.5 border-b border-hairline bg-cream/60 p-1">
        {([
          ['coverage', t('agency.coverage'), <HazardIcon key="c" size={12} />],
          ['sos', t('agency.queue'), <ListIcon key="s" size={12} />],
          ['dispatch', t('agency.dispatch'), <DirectionsIcon key="d" size={12} />],
        ] as const).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-full px-2 text-[9px] font-bold ${
              tab === id ? 'bg-white text-navy shadow-pill' : 'text-muted hover:text-navy'
            }`}
            aria-pressed={tab === id}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto p-2.5">
        {tab === 'coverage' && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <Stat label={t('agency.hospitals')} value={String(coverage.emergencyCapableFacilities)} />
              <Stat label={t('agency.ambulances')} value={String(props.ambulances.length)} />
              <Stat label={t('agency.coverage60')} value={`${coverage.percentAreaCovered}%`} warn={coverage.percentAreaCovered < 80} />
              <Stat label={t('agency.gapCells')} value={`${coverage.gapCells}/${coverage.totalCells}`} warn={coverage.gapCells > 0} />
            </div>
            <Honesty>{t('agency.coverageMethod')}</Honesty>

            <div className="rounded-2xl border border-hairline bg-cream/40 p-2">
              <h3 className="text-[10px] font-bold text-navy">{t('agency.evidenceTiers')}</h3>
              <div className="mt-1 flex flex-wrap gap-1">
                {Object.entries(coverage.evidenceCounts).map(([tier, count]) => (
                  <span key={tier} className="rounded-full border border-hairline bg-white px-1.5 py-0.5 text-[8px] font-semibold text-muted">
                    {t(`evidence.${tier}` as never)} · {count}
                  </span>
                ))}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {capabilities.map(([capability, count]) => (
                  <span key={capability} className="rounded-full bg-med-tint px-1.5 py-0.5 text-[8px] font-semibold text-med">
                    {capabilityLabel(capability, lang)} · {count}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-warn/30 bg-[#FFF7ED] p-2">
              <div className="flex items-center gap-1 text-[10px] font-bold text-warn">
                <AlertIcon size={12} /> {t('agency.gapsTitle')}
              </div>
              {coverage.gaps.length === 0 ? (
                <p className="mt-1 text-[8.5px] leading-relaxed text-muted">{t('agency.noGaps')}</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {coverage.gaps.slice(0, 3).map((cell) => (
                    <li key={cell.id} className="flex items-center justify-between gap-2 text-[8.5px] text-muted">
                      <span>{cell.center.lat.toFixed(3)}, {cell.center.lng.toFixed(3)}</span>
                      <span className="font-bold text-warn">{cell.travelMin >= 999 ? '—' : `${cell.travelMin} min`}</span>
                    </li>
                  ))}
                </ul>
              )}
              {coverage.preposition && (
                <p className="mt-1.5 rounded-lg bg-white/70 p-1.5 text-[8.5px] leading-relaxed text-muted">
                  <span className="font-bold text-navy">{t('agency.preposition')}:</span>{' '}
                  {coverage.preposition.lat.toFixed(3)}, {coverage.preposition.lng.toFixed(3)} · {t('agency.prepositionNote')}
                </p>
              )}
            </div>

            <div className={`rounded-2xl border p-2 ${props.hazard?.status === 'risk' ? 'border-warn/40 bg-[#FFF7ED]' : 'border-hairline bg-cream/40'}`}>
              <div className="flex items-center gap-1 text-[10px] font-bold text-navy">
                <HazardIcon size={12} className={props.hazard?.status === 'risk' ? 'text-warn' : 'text-med'} />
                {t('hazard.title')}
                <span className={`ms-auto rounded-full px-1.5 py-0.5 text-[8px] ${
                  props.hazard?.status === 'risk' ? 'bg-warn/10 text-warn' : props.hazard?.status === 'clear' ? 'bg-success/10 text-success' : 'bg-white text-muted'
                }`}>
                  {!props.hazard ? t('hazard.checking') : props.hazard.status === 'risk' ? t('hazard.risk') : props.hazard.status === 'clear' ? t('hazard.clear') : t('hazard.unavailable')}
                </span>
              </div>
              <p className="mt-1 text-[8.5px] leading-relaxed text-muted">{!props.hazard ? t('hazard.checking') : props.hazard.status === 'risk' ? t('hazard.riskNote') : props.hazard.status === 'clear' ? t('hazard.clearNote') : t('hazard.unavailable')}</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={props.onMonitor} className="flex h-9 items-center gap-1 rounded-full bg-med px-3 text-[9px] font-bold text-white hover:bg-med-hover">
                <CrossIcon size={11} /> {t('agency.monitor')}
              </button>
              <button type="button" onClick={props.onAccuracy} className="flex h-9 items-center gap-1 rounded-full border border-hairline bg-white px-3 text-[9px] font-bold text-navy hover:bg-cream">
                <ExternalIcon size={11} /> {t('nav.accuracy')}
              </button>
            </div>
          </>
        )}

        {tab === 'sos' && (
          <>
            <div className="flex gap-1">
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder={t('agency.importPlaceholder')}
                className="h-9 min-w-0 flex-1 rounded-full border border-hairline bg-white px-3 text-[9px] text-navy outline-none placeholder:text-muted/70"
                aria-label={t('agency.importPlaceholder')}
              />
              <button
                type="button"
                onClick={() => {
                  const report = decodeSos(code);
                  if (report) {
                    props.onImportSos(report);
                    setCode('');
                    props.onToast(t('agency.imported'));
                  } else {
                    props.onToast(t('agency.importInvalid'));
                  }
                }}
                className="h-9 rounded-full bg-navy px-3 text-[9px] font-bold text-white"
              >
                {t('agency.import')}
              </button>
            </div>
            {props.queue.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-hairline bg-cream/40 p-3 text-[9px] leading-relaxed text-muted">{t('agency.emptyQueue')}</p>
            ) : (
              props.queue.map((report) => (
                <SosCard
                  key={report.id}
                  report={report}
                  selected={selected?.id === report.id}
                  onSelect={() => {
                    props.onSelectSos(report.id);
                    setTab('dispatch');
                  }}
                  onStatus={props.onStatus}
                  onNavigate={props.onNavigateSos}
                  onShare={props.onShare}
                />
              ))
            )}
          </>
        )}

        {tab === 'dispatch' && (
          selected ? (
            <>
              <SosCard
                report={selected}
                selected
                onSelect={() => props.onSelectSos(selected.id)}
                onStatus={props.onStatus}
                onNavigate={props.onNavigateSos}
                onShare={props.onShare}
                expanded
              />
              <Honesty>{t('agency.dispatchHonesty')}</Honesty>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => props.onNavigateSos(selected)} className="flex h-10 items-center gap-1 rounded-full bg-med px-3 text-[9px] font-bold text-white hover:bg-med-hover">
                  <DirectionsIcon size={12} /> {t('agency.navigate')}
                </button>
                <a href={dialHref(selected.bestHospitalPhone ?? selected.emergencyNumber)} className="flex h-10 items-center gap-1 rounded-full border border-med/30 bg-white px-3 text-[9px] font-bold text-med">
                  <PhoneIcon size={12} /> {t('agency.call')}
                </a>
                <button type="button" onClick={() => props.onShare(selected)} className="flex h-10 items-center gap-1 rounded-full border border-hairline bg-white px-3 text-[9px] font-bold text-navy">
                  <ShareIcon size={12} /> {t('agency.share')}
                </button>
              </div>
              <div className="rounded-2xl border border-hairline bg-cream/40 p-2">
                <h3 className="text-[10px] font-bold text-navy">{t('agency.dispatchSummary')}</h3>
                <pre className="mt-1 whitespace-pre-wrap break-words text-[8px] leading-relaxed text-muted">{buildSosSummary(selected)}</pre>
              </div>
            </>
          ) : (
            <p className="rounded-2xl border border-dashed border-hairline bg-cream/40 p-3 text-[9px] leading-relaxed text-muted">{t('agency.emptyQueue')}</p>
          )
        )}
      </div>
      <p className="border-t border-hairline px-2.5 py-1.5 text-[7.5px] leading-relaxed text-muted">{t('agency.footer')}</p>
    </aside>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`rounded-2xl border p-2 ${warn ? 'border-warn/30 bg-[#FFF7ED]' : 'border-hairline bg-white'}`}>
      <div className="text-[7.5px] font-bold uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-0.5 text-[16px] font-extrabold leading-none ${warn ? 'text-warn' : 'text-navy'}`}>{value}</div>
    </div>
  );
}

function Honesty({ children }: { children: string }) {
  return <p className="rounded-xl bg-cream/60 px-2 py-1.5 text-[8px] leading-relaxed text-muted">{children}</p>;
}

function SosCard(props: {
  report: SosReport;
  selected: boolean;
  onSelect: () => void;
  onStatus: (id: string, status: SosStatus) => void;
  onNavigate: (report: SosReport) => void;
  onShare: (report: SosReport) => void;
  expanded?: boolean;
}) {
  const { t } = useI18n();
  const { report } = props;
  return (
    <article className={`rounded-2xl border p-2.5 ${props.selected ? 'border-med/60 bg-med-tint/30' : 'border-hairline bg-white'}`}>
      <button type="button" onClick={props.onSelect} className="block w-full text-start">
        <div className="flex items-center gap-1">
          <span className={`rounded-full px-1.5 py-0.5 text-[7.5px] font-extrabold uppercase ${
            report.status === 'new' ? 'bg-[#FEE4E2] text-[#B42318]' : report.status === 'acknowledged' ? 'bg-[#FEF0C7] text-[#B54708]' : report.status === 'dispatched' ? 'bg-med text-white' : 'bg-[#D1FADF] text-success'
          }`}>
            {t(`agency.status.${report.status}`)}
          </span>
          <span className="truncate text-[8px] text-muted">{new Date(report.createdAt).toLocaleString()}</span>
        </div>
        <h3 className="mt-1 text-[11px] font-bold leading-snug text-navy">{t(`condition.${report.condition}` as never)}</h3>
        {report.symptoms && <p className="mt-0.5 line-clamp-2 text-[8.5px] leading-snug text-muted">{report.symptoms}</p>}
        <p className="mt-0.5 line-clamp-1 text-[8px] text-muted">{report.address}</p>
        {report.bestHospitalName && (
          <p className="mt-1 rounded-lg bg-white px-1.5 py-1 text-[8px] font-semibold text-navy">
            {report.bestHospitalName}
            {report.etaMin ? ` · ${Math.round(report.etaMin)} ${t('units.min')}` : ''}
            {report.distanceKm ? ` · ${formatDistance(report.distanceKm, 'km')}` : ''}
          </p>
        )}
        <div className="mt-1 flex flex-wrap gap-1">
          {report.requiredCapabilities.slice(0, 3).map((capability) => (
            <span key={capability} className="rounded-full bg-cream px-1.5 py-0.5 text-[7.5px] font-semibold text-muted">{capability.replaceAll('_', ' ')}</span>
          ))}
          <span className="rounded-full border border-warn/30 bg-[#FFF7ED] px-1.5 py-0.5 text-[7.5px] font-semibold text-warn">{t('agency.community')}</span>
        </div>
      </button>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {report.status === 'new' && <StatusButton label={t('agency.acknowledge')} onClick={() => props.onStatus(report.id, 'acknowledged')} />}
        {(report.status === 'new' || report.status === 'acknowledged') && <StatusButton label={t('agency.dispatchAction')} onClick={() => props.onStatus(report.id, 'dispatched')} primary />}
        {report.status !== 'resolved' && <StatusButton label={t('agency.resolve')} onClick={() => props.onStatus(report.id, 'resolved')} />}
        <StatusButton label={t('agency.share')} onClick={() => props.onShare(report)} />
      </div>
      {props.expanded && (
        <div className="mt-1.5 flex gap-1">
          <button type="button" onClick={() => props.onNavigate(report)} className="flex h-8 flex-1 items-center justify-center gap-1 rounded-full bg-med text-[8.5px] font-bold text-white">
            <AmbulanceIcon size={11} /> {t('agency.dispatchRoute')}
          </button>
          <a href={dialHref(report.bestHospitalPhone ?? report.emergencyNumber)} className="flex h-8 items-center justify-center gap-1 rounded-full border border-med/30 px-2 text-[8.5px] font-bold text-med">
            <PhoneIcon size={11} /> {t('agency.call')}
          </a>
        </div>
      )}
    </article>
  );
}

function StatusButton({ label, onClick, primary }: { label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 rounded-full px-2 text-[8px] font-bold ${primary ? 'bg-med text-white' : 'border border-hairline bg-white text-navy hover:bg-cream'}`}
    >
      {label}
    </button>
  );
}
