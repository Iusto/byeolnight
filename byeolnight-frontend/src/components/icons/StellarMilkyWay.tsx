import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarMilkyWay(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-cloud`} x1="10" y1="85" x2="89" y2="15" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6C79B5" stopOpacity=".2" />
          <stop offset=".2" stopColor="#929DD5" />
          <stop offset=".43" stopColor="#E7BBC0" />
          <stop offset=".6" stopColor="#F4DEBA" />
          <stop offset=".8" stopColor="#B3B2D6" />
          <stop offset="1" stopColor="#637EBA" stopOpacity=".3" />
        </linearGradient>
        <linearGradient id={`${id}-dust`} x1="6" y1="87" x2="87" y2="12" gradientUnits="userSpaceOnUse">
          <stop stopColor="#58476B" stopOpacity="0" />
          <stop offset=".4" stopColor="#705B7C" />
          <stop offset=".74" stopColor="#8D7385" />
          <stop offset="1" stopColor="#736992" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g transform="translate(100 0) scale(-1 1)">
        <path d="M4 92C3 84 11 68 17 62C19 53 26 53 28 44C39 37 36 32 49 30C60 29 62 17 72 16C80 15 87 5 94 3C92 14 89 21 91 28C84 36 80 41 77 50C67 64 58 62 53 72C44 79 40 80 35 87C24 88 15 96 4 94Z"
          fill={`url(#${id}-cloud)`} opacity=".26" />
        <path d="M5 90C10 73 17 71 23 58C33 48 28 44 41 37C49 28 59 31 67 22C74 19 77 9 90 5C86 14 91 17 86 24C83 37 75 38 72 49C63 60 54 56 50 67C38 78 35 76 27 86C18 89 13 92 5 94Z"
          fill={`url(#${id}-cloud)`} />
        <path d="M8 88C20 74 21 65 32 59C38 54 35 51 45 45C52 41 50 36 60 32C69 29 69 26 84 15C73 30 73 34 62 40C58 44 59 47 51 51C41 56 44 61 35 66C28 69 22 78 8 88Z"
          fill={`url(#${id}-dust)`} />
        <g strokeLinecap="round">
          <path d="M12 80h.3m5-9h.3m7-5h.3m4-12h.3m7-8h.3m1-5h.3m10-2h.3m2-6h.3m10-9h.3m10-1h.3m4-7h.3m9-3h.3
                   M21 83h.3m9-7h.3m2-6h.3m8-4h.3m4-7h.3m9-1h.3m5-9h.3m6-5h.3m7-8h.3m1-7h.3"
            stroke="#FFF1DB" strokeWidth="2.4" />
          <path d="M12 46h.2m8-17h.3m12-11h.3m47 46h.3m3 18h.3m-20 4h.3m-10-10h.3M88 41h.3"
            stroke="#ACC2E7" strokeWidth="2.1" />
        </g>
        <path className="stella-art-glow" d="M59 34l1.6 4.4L65 40l-4.4 1.6L59 46l-1.6-4.4L53 40l4.4-1.6Z
                 M30 60l1.1 3.2L34 64.5l-2.9 1.1L30 69l-1.1-3.4-3.2-1.1 3.2-1.3Z" fill="#FFF6D9" />
      </g>
    </IconArtwork>
  );
}
