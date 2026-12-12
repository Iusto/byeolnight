import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarOrion(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-figure`} x1="23" y1="14" x2="74" y2="85" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ECAB83" />
          <stop offset=".4" stopColor="#D9BFE2" />
          <stop offset="1" stopColor="#7AB6DD" />
        </linearGradient>
      </defs>
      <path d="M26 21L51 12L72 29L65 47L52 52L39 57L26 21ZM39 57L23 80L73 85L65 47"
        stroke={`url(#${id}-figure)`} strokeWidth="2.2" strokeLinejoin="round" opacity=".84" />
      <circle cx="51" cy="12" r="2.6" fill="#DECFE5" />
      <circle cx="72" cy="29" r="3.8" fill="#CADEEF" />
      <circle cx="23" cy="80" r="3.7" fill="#A9C6E7" />
      <path d="M26 12L28.7 18.2L35 21L28.7 23.8L26 30L23.4 23.8L17 21L23.4 18.2Z" fill="#FFBC92" />
      <path d="M73 76L75.7 82.3L82 85L75.7 87.7L73 94L70.3 87.7L64 85L70.3 82.3Z" fill="#B5E8FF" />
      <path d="M35 58.5L69 45.5" stroke="#FADCB6" strokeWidth="3.2" strokeLinecap="round" />
      <g className="stella-art-glow" fill="#FFF1CE">
        <circle cx="39" cy="57" r="5.1" />
        <circle cx="52" cy="52" r="5.6" />
        <circle cx="65" cy="47" r="5.1" />
      </g>
      <path d="M49 61L49 70" stroke="#B6A5CC" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="49" cy="70" r="2.8" fill="#DFB4CF" />
    </IconArtwork>
  );
}
