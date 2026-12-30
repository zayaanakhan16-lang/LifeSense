import { useEffect, useState } from 'react';
import type { Facility, PhotoInfo } from '../types';
import { useI18n } from '../i18n';
import { resolveFacilityPhoto } from '../lib/photos';
import { HospitalIcon } from './Icons';

interface FacilityPhotoProps {
  facility: Facility;
  className?: string;
  large?: boolean;
}

export function FacilityPhoto(props: FacilityPhotoProps) {
  const { t } = useI18n();
  const [photo, setPhoto] = useState<PhotoInfo | undefined>(props.facility.photo);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setPhoto(props.facility.photo);
    setFailed(false);
    if (props.facility.photo || props.facility.source === 'google') return;
    let cancelled = false;
    resolveFacilityPhoto(props.facility).then((result) => {
      if (!cancelled && result) setPhoto(result);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [props.facility.id, props.facility.photo, props.facility.source]);

  if (photo && !failed && photo.url) {
    return (
      <figure className={`relative overflow-hidden bg-med-tint ${props.className ?? ''}`}>
        <img
          src={photo.url}
          alt={props.facility.name}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${props.large ? 'min-h-[150px]' : ''}`}
        />
        <figcaption className="absolute inset-x-0 bottom-0 bg-navy/75 px-1.5 py-0.5 text-[7.5px] font-medium leading-tight text-white">
          {photo.pageUrl ? (
            <a href={photo.pageUrl} target="_blank" rel="noreferrer" className="hover:underline">
              {photo.attribution}
            </a>
          ) : (
            photo.attribution
          )}
        </figcaption>
      </figure>
    );
  }

  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-med-tint via-white to-cream ${props.className ?? ''}`}>
      <HospitalIcon size={props.large ? 38 : 22} className="text-med/60" />
      <span className="absolute inset-x-0 bottom-0 bg-white/85 px-1 py-0.5 text-center text-[7px] font-semibold text-muted">
        {t('photo.unavailable')}
      </span>
    </div>
  );
}
