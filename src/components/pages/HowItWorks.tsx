import { useI18n } from '../../i18n';
import { PageShell } from '../PageShell';
import { ClockIcon, CrossIcon, GlobeIcon, ShieldIcon, StarIcon } from '../Icons';
import accuracy from '../../data/accuracy.json';
import { EMERGENCY_DATA } from '../../lib/emergency';

interface HowItWorksProps {
  onBack: () => void;
  onOpenMap: () => void;
}

export function HowItWorks({ onBack, onOpenMap }: HowItWorksProps) {
  const { t } = useI18n();
  const items = [
    { icon: ClockIcon, title: t('pages.how.b1Title'), body: t('pages.how.b1') },
    { icon: GlobeIcon, title: t('pages.how.b2Title'), body: t('pages.how.b2') },
    { icon: ShieldIcon, title: t('pages.how.b3Title'), body: t('pages.how.b3') },
    { icon: CrossIcon, title: t('pages.how.b4Title'), body: t('pages.how.b4') },
  ];
  const stats = [
    { value: String(accuracy.conditions), label: t('pages.how.stat1') },
    { value: String(EMERGENCY_DATA.meta.count), label: t('pages.how.stat2') },
    { value: String(accuracy.languages), label: t('pages.how.stat3') },
  ];
  return (
    <PageShell title={t('pages.how.title')} onBack={onBack}>
      <div className="grid gap-6 md:grid-cols-[1.1fr_0.9fr] md:items-start">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-hairline bg-white px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-med shadow-pill">
            <StarIcon size={11} />
            LifeSense
          </div>
          <h2 className="text-[28px] font-extrabold leading-[1.08] tracking-tight text-navy sm:text-[34px]">
            {t('pages.how.title')}
          </h2>
          <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-muted">{t('pages.how.lede')}</p>
          <button
            type="button"
            onClick={onOpenMap}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-med px-5 text-[12px] font-bold text-white shadow-[0_10px_28px_rgba(20,120,232,0.3)] hover:bg-med-hover"
          >
            <CrossIcon size={15} />
            {t('pages.how.cta')}
          </button>
        </div>
        <div className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
          <div className="grid grid-cols-3 gap-2">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-cream/70 p-2.5 text-center">
                <div className="text-[20px] font-extrabold text-navy">{stat.value}</div>
                <div className="mt-0.5 text-[8px] font-semibold leading-tight text-muted">{stat.label}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-2xl border border-dashed border-med/30 bg-med-tint/60 p-3">
            <div className="text-[10px] font-bold text-navy">{t('status.liveOsm')}</div>
            <p className="mt-1 text-[9.5px] leading-relaxed text-muted">{t('pages.accuracy.osm')}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <section key={item.title} className="rounded-3xl border border-hairline bg-white p-4 shadow-pill">
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-med-tint text-med">
                  <Icon size={18} />
                </span>
                <span className="text-[9px] font-extrabold tracking-[0.12em] text-muted">0{index + 1}</span>
              </div>
              <h3 className="text-[13px] font-extrabold text-navy">{item.title}</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{item.body}</p>
            </section>
          );
        })}
      </div>

      <div className="mt-6 rounded-3xl bg-navy p-4 text-white sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-extrabold">{t('app.tagline')}</h3>
            <p className="mt-1 max-w-xl text-[10px] leading-relaxed text-white/70">{t('footer.disclaimer')}</p>
          </div>
          <button type="button" onClick={onOpenMap} className="rounded-full bg-white px-4 py-2 text-[11px] font-bold text-navy hover:bg-med-tint">
            {t('pages.how.cta')}
          </button>
        </div>
      </div>
    </PageShell>
  );
}
