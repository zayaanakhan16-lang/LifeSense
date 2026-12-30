import { useI18n } from '../i18n';
import { CompassIcon, GlobeIcon, LayersIcon, LocateIcon, MinusIcon, PlusIcon, ShieldIcon } from './Icons';

interface MapControlsProps {
  pitch: number;
  mapStyle: 'light' | 'satellite';
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  onTogglePitch: () => void;
  onToggleStyle: () => void;
  showHazard: boolean;
  onToggleHazard: () => void;
}

export function MapControls(props: MapControlsProps) {
  const { t } = useI18n();
  const button = 'flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-white text-navy shadow-pill transition-colors hover:bg-cream';
  return (
    <div className="pointer-events-auto absolute bottom-[92px] start-3 z-30 flex flex-col gap-1.5 sm:bottom-[96px] sm:start-4" aria-label={t('app.name')}>
      <div className="flex flex-col overflow-hidden rounded-full border border-hairline bg-white shadow-pill">
        <button type="button" onClick={props.onZoomIn} className="flex h-10 w-10 items-center justify-center text-navy hover:bg-cream" aria-label="Zoom in">
          <PlusIcon size={17} />
        </button>
        <span className="mx-2 h-px bg-hairline" />
        <button type="button" onClick={props.onZoomOut} className="flex h-10 w-10 items-center justify-center text-navy hover:bg-cream" aria-label="Zoom out">
          <MinusIcon size={17} />
        </button>
      </div>
      <button type="button" onClick={props.onLocate} className={button} aria-label={t('search.myLocation')} title={t('search.myLocation')}>
        <LocateIcon size={17} />
      </button>
      <button type="button" onClick={props.onTogglePitch} className={`${button} relative`} aria-label="3D / 2D" title={props.pitch > 10 ? '2D' : '3D'}>
        <CompassIcon size={18} />
        <span className="absolute mt-7 text-[8px] font-bold text-muted">{props.pitch > 10 ? '2D' : '3D'}</span>
      </button>
      <button
        type="button"
        onClick={props.onToggleStyle}
        className={`${button} relative`}
        aria-label={props.mapStyle === 'light' ? 'Satellite' : 'Light'}
        title={props.mapStyle === 'light' ? 'Satellite' : 'Light'}
      >
        {props.mapStyle === 'light' ? <LayersIcon size={18} /> : <GlobeIcon size={18} />}
      </button>
      <button
        type="button"
        onClick={props.onToggleHazard}
        className={`${button} relative ${props.showHazard ? 'border-warn/50 bg-[#FFF7ED] text-warn' : ''}`}
        aria-label={t('hazard.toggle')}
        title={t('hazard.toggle')}
        aria-pressed={props.showHazard}
      >
        <ShieldIcon size={17} />
        <span className="absolute mt-7 text-[8px] font-bold text-muted">{props.showHazard ? 'S-1' : 'S-1'}</span>
      </button>
    </div>
  );
}
