import type { SVGProps } from 'react';
import type { ConditionId, Maneuver } from '../types';

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

function Svg({ size = 18, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function LogoMark({ size = 30, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" {...props}>
      <rect width="40" height="40" rx="12" fill="#0B2C59" />
      <path d="M16.5 8h7v8.5H32v7h-8.5V32h-7v-8.5H8v-7h8.5z" fill="#1478E8" />
      <circle cx="30" cy="11" r="3.4" fill="#F7C233" />
    </svg>
  );
}

export const SearchIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></Svg>
);
export const LocateIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="3.2" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></Svg>
);
export const MoreIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="19" cy="12" r="1.2" fill="currentColor" /></Svg>
);
export const PhoneIcon = (p: IconProps) => (
  <Svg {...p}><path d="M5 3.8h3.2l1.5 4-2 1.4a13 13 0 0 0 5.1 5.1l1.4-2 4 1.5V17a2.2 2.2 0 0 1-2.4 2.2A15.8 15.8 0 0 1 3.8 6.2 2.2 2.2 0 0 1 5 3.8Z" /></Svg>
);
export const CloseIcon = (p: IconProps) => (
  <Svg {...p}><path d="m6 6 12 12M18 6 6 18" /></Svg>
);
export const ChevronDown = (p: IconProps) => <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>;
export const ChevronRight = (p: IconProps) => <Svg {...p}><path d="m9 6 6 6-6 6" /></Svg>;
export const ChevronLeft = (p: IconProps) => <Svg {...p}><path d="m15 6-6 6 6 6" /></Svg>;
export const PlusIcon = (p: IconProps) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const MinusIcon = (p: IconProps) => <Svg {...p}><path d="M5 12h14" /></Svg>;
export const LayersIcon = (p: IconProps) => (
  <Svg {...p}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></Svg>
);
export const CompassIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></Svg>
);
export const GlobeIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9Z" /></Svg>
);
export const HospitalIcon = (p: IconProps) => (
  <Svg {...p}><path d="M4 21V8.5L12 4l8 4.5V21" /><path d="M9 21v-7h6v7" /><path d="M12 8v4M10 10h4" /></Svg>
);
export const AmbulanceIcon = (p: IconProps) => (
  <Svg {...p}><path d="M3 16V7h10v9" /><path d="M13 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /><path d="M7 9.5h3M8.5 8v3" /></Svg>
);
export const DirectionsIcon = (p: IconProps) => (
  <Svg {...p}><path d="m12 3 9 9-9 9-9-9 9-9Z" /><path d="M9 15v-3a2 2 0 0 1 2-2h4" /><path d="m13 8 2 2-2 2" /></Svg>
);
export const DownloadIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></Svg>
);
export const ShareIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.3 10.8 7.4-4.2M8.3 13.2l7.4 4.2" /></Svg>
);
export const SettingsIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.1 2.1-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-3v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L6.6 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 5.4 14H5v-3h.4a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L6.6 8l2.1-2.1.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V4h3v.7a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L18.8 8l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.4v3H20a1.7 1.7 0 0 0-1.6 1Z" /></Svg>
);
export const BackIcon = (p: IconProps) => <Svg {...p}><path d="m10 6-6 6 6 6" /><path d="M4 12h16" /></Svg>;
export const CheckIcon = (p: IconProps) => <Svg {...p}><path d="m5 12 4.5 4.5L19 7" /></Svg>;
export const AlertIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 3 2.8 20h18.4L12 3Z" /><path d="M12 9v5" /><circle cx="12" cy="17" r=".8" fill="currentColor" /></Svg>
);
export const InfoIcon = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r=".8" fill="currentColor" /></Svg>
);
export const ExternalIcon = (p: IconProps) => (
  <Svg {...p}><path d="M14 4h6v6" /><path d="m20 4-8 8" /><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4" /></Svg>
);
export const ListIcon = (p: IconProps) => (
  <Svg {...p}><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r=".8" fill="currentColor" /><circle cx="4" cy="12" r=".8" fill="currentColor" /><circle cx="4" cy="18" r=".8" fill="currentColor" /></Svg>
);
export const PlayIcon = (p: IconProps) => <Svg {...p}><path d="m8 5 11 7-11 7V5Z" /></Svg>;
export const StopIcon = (p: IconProps) => <Svg {...p}><rect x="6" y="6" width="12" height="12" rx="2" /></Svg>;
export const ClockIcon = (p: IconProps) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
export const ShieldIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 3 5 6v5c0 4.3 2.8 7.6 7 10 4.2-2.4 7-5.7 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></Svg>
);
export const MicIcon = (p: IconProps) => (
  <Svg {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" /></Svg>
);
export const SpeakerIcon = (p: IconProps) => (
  <Svg {...p}><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11" /></Svg>
);
export const SpeakerOffIcon = (p: IconProps) => (
  <Svg {...p}><path d="M4 9v6h4l5 4V5L8 9H4Z" /><path d="m17 9 5 5M22 9l-5 5" /></Svg>
);
export const RepeatIcon = (p: IconProps) => (
  <Svg {...p}><path d="M17 2 21 6l-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="m7 22-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></Svg>
);
export const HazardIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 3 2.8 20h18.4L12 3Z" /><path d="M12 9v4" /><circle cx="12" cy="16.6" r=".8" fill="currentColor" /></Svg>
);
export const CrossIcon = ({ size = 16, ...props }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...props}>
    <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3Z" fill="currentColor" />
  </svg>
);
export const StarIcon = (p: IconProps) => (
  <Svg {...p}><path d="m12 3 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.2l5.9-.8L12 3Z" /></Svg>
);
export const BedIcon = (p: IconProps) => (
  <Svg {...p}><path d="M3 20V8M3 14h18v6M21 20v-4" /><path d="M7 14V9h6a3 3 0 0 1 3 3v2" /><circle cx="8.5" cy="8" r="1.8" /></Svg>
);
export const DropletIcon = (p: IconProps) => (
  <Svg {...p}><path d="M12 3s6 6.3 6 11a6 6 0 0 1-12 0c0-4.7 6-11 6-11Z" /></Svg>
);
export const ConditionIcon = ({ id, size = 16, ...props }: IconProps & { id: ConditionId }) => {
  const common = { size };
  switch (id) {
    case 'heart':
      return <Svg {...common} {...props}><path d="M12 20s-7-4.2-7-9.2A4 4 0 0 1 12 7a4 4 0 0 1 7 3.8c0 5-7 9.2-7 9.2Z" /></Svg>;
    case 'stroke':
      return <Svg {...common} {...props}><path d="M9 5a3 3 0 0 1 5 .8A3 3 0 0 1 18 9c1.5.5 2.2 2.2 1.4 3.6.8 1.4.1 3.1-1.4 3.6a3 3 0 0 1-4 1.6A3 3 0 0 1 9 19a3 3 0 0 1-5-.8 3 3 0 0 1 0-6A3 3 0 0 1 5 9c0-1.7 1.5-3 3.2-3 .2-1 .5-1.6.8-1Z" /><path d="M9 12h6M12 9v6" /></Svg>;
    case 'trauma':
      return <Svg {...common} {...props}><path d="M4 17h10l4-4a2 2 0 0 0-3-3l-3 3H8" /><circle cx="7" cy="19" r="2" /><path d="M3 7h6M6 4v6" /></Svg>;
    case 'burns':
      return <Svg {...common} {...props}><path d="M12 21c3.5 0 6-2.4 6-5.7 0-2.5-1.4-4.4-3-6.3-.7 1.5-1.7 2.5-2.5 2.9C12.8 8 11.8 5 10 3c.2 2.6-1.3 4.4-2.5 6.1C6.2 11 6 12.6 6 14.5 6 18 8.5 21 12 21Z" /></Svg>;
    case 'maternity':
      return <Svg {...common} {...props}><circle cx="12" cy="5.5" r="2.2" /><path d="M12 8v6" /><path d="M12 11c2.6 0 4.5 1.8 4.5 4.3V18" /><path d="M12 14c-2.2 0-3.5 1.5-3.5 3.5V20" /><path d="M8.5 20h7" /></Svg>;
    case 'child':
      return <Svg {...common} {...props}><circle cx="12" cy="9" r="4" /><path d="M5 21c.5-4 3.2-6.2 7-6.2s6.5 2.2 7 6.2" /><path d="M10.5 8.5h.1M13.5 8.5h.1" /></Svg>;
    case 'snakebite':
      return <Svg {...common} {...props}><path d="M4 18c3 0 3-3 6-3s3 3 6 3 3-2 4-2" /><path d="M6 14c-2.5-2-2.5-5.5 0-7.5 2-1.5 5-1 6.5 1 1.3 1.7 1 4-1 4.5-1.4.4-2.4-.8-1.9-2" /><circle cx="5" cy="9" r=".8" fill="currentColor" /></Svg>;
    case 'breathing':
      return <Svg {...common} {...props}><path d="M11 12V6a3 3 0 0 1 6 0v6" /><path d="M11 12H6a3 3 0 0 0 0 6h5" /><path d="M7 18h4M14 6h1" /></Svg>;
    case 'poisoning':
      return <Svg {...common} {...props}><path d="M9 3h6M10 3v5l-4 8a3 3 0 0 0 2.7 4.3h6.6A3 3 0 0 0 18 16l-4-8V3" /><path d="M8 15h8" /><path d="M12 11v3M10.5 12.5h3" /></Svg>;
    case 'dialysis':
      return <Svg {...common} {...props}><path d="M12 3s6 6.3 6 11a6 6 0 0 1-12 0c0-4.7 6-11 6-11Z" /><path d="M9.5 13.5c1.7-1 3.3 1 5-.5" /></Svg>;
    case 'bleeding':
      return <Svg {...common} {...props}><path d="M12 3s5 5.5 5 9.5a5 5 0 0 1-10 0C7 8.5 12 3 12 3Z" /><path d="M8 18h8" /></Svg>;
    default:
      return <CrossIcon size={size} {...props} />;
  }
};

export const TurnIcon = ({ maneuver, size = 28, ...props }: IconProps & { maneuver: Maneuver }) => {
  const common = { size, strokeWidth: 2.4 };
  switch (maneuver) {
    case 'left':
    case 'slight-left':
      return <Svg {...common} {...props}><path d={maneuver === 'left' ? 'M18 19V9H6' : 'M18 19v-4l-8-8H6'} /><path d="m10 4-4 3 4 3" /></Svg>;
    case 'right':
    case 'slight-right':
      return <Svg {...common} {...props}><path d={maneuver === 'right' ? 'M6 19V9h12' : 'M6 19v-4l8-8h4'} /><path d="m14 4 4 3-4 3" /></Svg>;
    case 'uturn':
      return <Svg {...common} {...props}><path d="M8 19V9a4 4 0 0 1 8 0v10" /><path d="m12 16 4 3 4-3" /></Svg>;
    case 'roundabout':
      return <Svg {...common} {...props}><circle cx="12" cy="12" r="5" /><path d="M12 3v4M21 12h-4M12 21v-4M3 12h4" /><path d="m9 6 3 1 3-1" /></Svg>;
    case 'merge':
      return <Svg {...common} {...props}><path d="M6 20c0-6 3-9 9-9h3" /><path d="m15 7 4 4-4 4" /></Svg>;
    case 'ramp':
      return <Svg {...common} {...props}><path d="M5 20h6c0-6 3-9 8-9" /><path d="m16 7 4 4-4 4" /></Svg>;
    case 'arrive':
      return <Svg {...common} {...props}><path d="M12 21s6-5.4 6-10a6 6 0 0 0-12 0c0 4.6 6 10 6 10Z" /><circle cx="12" cy="11" r="2" /></Svg>;
    case 'depart':
      return <Svg {...common} {...props}><circle cx="12" cy="12" r="3" /><path d="M12 2v5M22 12h-5M12 22v-5M2 12h5" /></Svg>;
    case 'straight':
    case 'continue':
      return <Svg {...common} {...props}><path d="M12 21V4" /><path d="m6 10 6-6 6 6" /></Svg>;
    default:
      return <Svg {...common} {...props}><path d="M12 21V4" /><path d="m6 10 6-6 6 6" /></Svg>;
  }
};
