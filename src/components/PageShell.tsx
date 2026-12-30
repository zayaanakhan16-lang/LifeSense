import type { ReactNode } from 'react';
import { useI18n } from '../i18n';
import { BackIcon } from './Icons';

interface PageShellProps {
  title: string;
  children: ReactNode;
  onBack: () => void;
  wide?: boolean;
}

export function PageShell({ title, children, onBack, wide = false }: PageShellProps) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-x-0 bottom-0 top-[52px] z-40 overflow-y-auto bg-cream ls-fade-in">
      <div className="sticky top-0 z-10 border-b border-hairline bg-cream/90 backdrop-blur-xl">
        <div className={`mx-auto flex h-12 items-center gap-2 px-3 sm:px-5 ${wide ? 'max-w-6xl' : 'max-w-4xl'}`}>
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 items-center gap-1.5 rounded-full border border-hairline bg-white px-3 text-[11px] font-bold text-navy shadow-pill hover:bg-cream"
          >
            <BackIcon size={14} />
            {t('nav.back')}
          </button>
          <h1 className="truncate text-[13px] font-extrabold text-navy">{title}</h1>
        </div>
      </div>
      <div className={`mx-auto px-3 pb-16 pt-5 sm:px-5 ${wide ? 'max-w-6xl' : 'max-w-4xl'}`}>{children}</div>
    </div>
  );
}
