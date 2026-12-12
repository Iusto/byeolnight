import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Constellation(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-thread`} x1="9" y1="72" x2="90" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6FAFCF" />
          <stop offset=".64" stopColor="#BAEBDC" />
          <stop offset="1" stopColor="#FFD9A0" />
        </linearGradient>
      </defs>
      <path d="M10 65L25 48L39 46L53 52L65 69L84 63L88 42L53 52"
        stroke={`url(#${id}-thread)`} strokeWidth="3.8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M20 23h.3m27 7h.3m21-7h.2M20 76h.3m23-1h.3m37 6h.2"
        stroke="#90AAC9" strokeWidth="2" strokeLinecap="round" />
      <g fill="#D6F8EE">
        <circle cx="25" cy="48" r="4.3" />
        <circle cx="39" cy="46" r="4.1" />
        <circle cx="53" cy="52" r="4.6" />
        <circle cx="65" cy="69" r="4.4" />
        <circle cx="84" cy="63" r="4.4" />
      </g>
      <path d="M10 58L12 63L17 65L12 67L10 72L8 67L3 65L8 63Z" fill="#C4F0FF" />
      <path className="stella-art-glow" d="M88 33L90.5 39.5L97 42L90.5 44.5L88 51L85.5 44.5L79 42L85.5 39.5Z" fill="#FFE1AD" />
    </IconArtwork>
  );
}
