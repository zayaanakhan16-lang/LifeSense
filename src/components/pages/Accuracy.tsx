import { useI18n } from '../../i18n';
import { PageShell } from '../PageShell';
import accuracy from '../../data/accuracy.json';
import { EMERGENCY_DATA } from '../../lib/emergency';
import { AlertIcon, CheckIcon, ExternalIcon, GlobeIcon, InfoIcon, ShieldIcon } from '../Icons';

interface AccuracyProps {
  onBack: () => void;
}

const BADGE_STYLE: Record<string, string> = {
  OSM_DOCUMENTED: 'border-med/30 bg-med-tint text-med',
  GOOGLE_PHONE_VERIFIED: 'border-med/40 bg-white text-med',
  NAME_INFERRED: 'border-hairline bg-cream text-navy',
  UNVERIFIED: 'border-hairline bg-[#F4F3EF] text-muted',
};

export function Accuracy({ onBack }: AccuracyProps) {
  const { t } = useI18n();
  const rows = [
    {
      layer: t('pages.accuracy.emergency'),
      value: t('pages.accuracy.emergencyVal'),
      note: t('pages.accuracy.emergencyNote'),
      tone: 'text-success',
    },
    {
      layer: t('pages.accuracy.geometry'),
      value: t('pages.accuracy.geometryVal'),
      note: t('pages.accuracy.geometryNote'),
      tone: 'text-success',
    },
    {
      layer: 'OSM emergency=yes',
      value: `${accuracy.osmdocumented.pct}%`,
      note: `${accuracy.osmdocumented.documentedEmergency} / ${accuracy.osmdocumented.hospitalsSampled} · ${accuracy.osmdocumented.sample}`,
      tone: 'text-warn',
    },
    {
      layer: t('pages.accuracy.phone'),
      value: t('pages.accuracy.phoneVal'),
      note: t('pages.accuracy.phoneNote'),
      tone: 'text-navy',
    },
    {
      layer: t('pages.accuracy.capability'),
      value: t('pages.accuracy.capabilityVal'),
      note: t('pages.accuracy.capabilityNote'),
      tone: 'text-navy',
    },
  ];
  const badges = ['OSM_DOCUMENTED', 'GOOGLE_PHONE_VERIFIED', 'NAME_INFERRED', 'UNVERIFIED'] as const;
  return (
    <PageShell title={t('pages.accuracy.title')} onBack={onBack} wide>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        <div>
          <h2 className="text-[26px] font-extrabold leading-tight tracking-tight text-navy sm:text-[32px]">{t('pages.accuracy.title')}</h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">{t('pages.accuracy.lede')}</p>

          <div className="mt-4 overflow-hidden rounded-3xl border border-hairline bg-white shadow-pill">
            <table className="ls-table w-full border-collapse">
              <thead>
                <tr>
                  <th>{t('pages.accuracy.tableLayer')}</th>
                  <th>{t('pages.accuracy.tableMeasured')}</th>
                  <th className="hidden sm:table-cell">{t('pages.accuracy.tableMeaning')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.layer} className="align-top">
                    <td className="font-bold text-navy">{row.layer}</td>
                    <td className={`whitespace-nowrap font-extrabold ${row.tone}`}>{row.value}</td>
                    <td className="hidden text-[11px] leading-relaxed text-muted sm:table-cell">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-hairline bg-cream/50 px-3 py-2 text-[9.5px] leading-relaxed text-muted sm:hidden">
              {rows.map((row) => (
                <div key={row.layer} className="mb-1.5 last:mb-0">
                  <span className="font-bold text-navy">{row.layer}: </span>
                  {row.note}
                </div>
              ))}
            </div>
          </div>

          <h3 className="mt-5 text-[13px] font-extrabold text-navy">{t('pages.accuracy.badges')}</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {badges.map((badge) => (
              <div key={badge} className="flex items-start gap-2 rounded-2xl border border-hairline bg-white p-3 shadow-pill">
                <span className={`shrink-0 rounded-full border px-2 py-1 text-[8.5px] font-bold tracking-wide ${BADGE_STYLE[badge]}`}>
                  {t(`evidence.${badge}` as never)}
                </span>
                <p className="text-[10px] leading-relaxed text-muted">
                  {t(`detail.evidence${badge === 'OSM_DOCUMENTED' ? 'Osm' : badge === 'GOOGLE_PHONE_VERIFIED' ? 'Google' : badge === 'NAME_INFERRED' ? 'Inferred' : 'Unverified'}` as never)}
                </p>
              </div>
            ))}
          </div>

          <h3 className="mt-5 text-[13px] font-extrabold text-navy">{t('pages.accuracy.sources')}</h3>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <div className="rounded-2xl border border-hairline bg-white p-3 shadow-pill">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-navy"><GlobeIcon size={13} className="text-med" />Google</div>
              <p className="text-[10px] leading-relaxed text-muted">{t('pages.accuracy.google')}</p>
            </div>
            <div className="rounded-2xl border border-hairline bg-white p-3 shadow-pill">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-navy"><ShieldIcon size={13} className="text-med" />OpenStreetMap + OSRM</div>
              <p className="text-[10px] leading-relaxed text-muted">{t('pages.accuracy.osm')}</p>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-dashed border-warn/50 bg-[#FFF7ED] p-3">
            <div className="flex items-start gap-2">
              <AlertIcon size={15} className="mt-0.5 shrink-0 text-warn" />
              <p className="text-[10.5px] font-semibold leading-relaxed text-warn">{t('pages.accuracy.noClaims')}</p>
            </div>
          </div>

          <a
            href="https://github.com/zayaanakhan16-lang/LifeSense/blob/main/ACCURACY_REPORT.md"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-med hover:underline"
          >
            {t('pages.accuracy.report')}
            <ExternalIcon size={12} />
          </a>
        </div>

        <aside className="space-y-2.5">
          <div className="rounded-3xl bg-navy p-4 text-white shadow-pill">
            <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/60">{t('pages.accuracy.emergency')}</div>
            <div className="mt-1 flex items-end gap-1">
              <span className="text-[36px] font-extrabold leading-none">{accuracy.dialablePct}%</span>
              <span className="pb-1 text-[10px] font-semibold text-white/70">{t('pages.accuracy.emergencyVal')}</span>
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-white/70">{t('pages.accuracy.emergencyNote')}</p>
            <div className="mt-2 flex items-center gap-1 text-[9px] text-white/60">
              <CheckIcon size={11} />
              {EMERGENCY_DATA.meta.updated}
            </div>
          </div>
          <div className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-navy"><InfoIcon size={13} className="text-med" />Measured, not marketed</div>
            <ul className="space-y-2 text-[10px] leading-relaxed text-muted">
              <li className="flex gap-1.5"><CheckIcon size={12} className="mt-0.5 shrink-0 text-success" />{t('pages.accuracy.geometryVal')} · {t('pages.accuracy.geometry')}</li>
              <li className="flex gap-1.5"><CheckIcon size={12} className="mt-0.5 shrink-0 text-success" />{t('pages.accuracy.emergencyVal')} · {t('pages.accuracy.emergency')}</li>
              <li className="flex gap-1.5"><InfoIcon size={12} className="mt-0.5 shrink-0 text-warn" />{t('pages.accuracy.phone')} · {t('pages.accuracy.phoneVal')}</li>
              <li className="flex gap-1.5"><InfoIcon size={12} className="mt-0.5 shrink-0 text-warn" />{t('pages.accuracy.capability')} · {t('pages.accuracy.capabilityVal')}</li>
            </ul>
          </div>
          <div className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
            <div className="text-[10px] font-bold text-navy">Dataset</div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
              <span>ISO entries</span><span className="font-bold text-navy">{EMERGENCY_DATA.meta.count}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
              <span>Languages / RTL</span><span className="font-bold text-navy">{accuracy.languages} / {accuracy.rtlLanguages}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
              <span>Conditions</span><span className="font-bold text-navy">{accuracy.conditions}</span>
            </div>
            <p className="mt-2 text-[8.5px] leading-relaxed text-muted">{EMERGENCY_DATA.meta.source}</p>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
