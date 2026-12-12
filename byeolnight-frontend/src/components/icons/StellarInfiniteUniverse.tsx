import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarInfiniteUniverse(props: ArtworkProps) {
  const id = useId();
  const ribbon = 'M50 50C38 34 30 28 22 31C9 34 7 50 12 60C16 69 26 72 34 65C43 60 55 40 66 33C78 25 88 30 91 42C95 55 88 68 79 70C69 72 60 63 50 50Z';

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-ribbon`} x1="12" y1="36" x2="85" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#77DAD2" />
          <stop offset=".22" stopColor="#CEF9DE" />
          <stop offset=".4" stopColor="#A8A2D9" />
          <stop offset=".62" stopColor="#857AB8" />
          <stop offset=".82" stopColor="#E8B6D7" />
          <stop offset="1" stopColor="#FFE2B3" />
        </linearGradient>
      </defs>

      <g transform="rotate(-12 50 50)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={ribbon} stroke="#37445C" strokeWidth="13" />
        <path d={ribbon} stroke={`url(#${id}-ribbon)`} strokeWidth="10" />
        <path d="M42 41Q51 53 58 59" stroke="#4C4A72" strokeWidth="12.2" />
        <path d="M37 36Q47 45 54 54T68 67" stroke={`url(#${id}-ribbon)`} strokeWidth="10" />
        <path d="M12 48C12 35 20 28 28 30M70 33Q82 26 88 39M48 46Q54 54 60 59"
          stroke="#FFF5D9" opacity=".85" strokeWidth="1.8" />
      </g>

      <path className="stella-art-glow" d="M78 13Q78.5 18.5 84 20Q78.5 21 78 26Q77 21 72 20Q77 18.5 78 13Z" fill="#FFF0C7" />
      <circle cx="23" cy="80" r="1.7" fill="#A4D8D8" />
    </IconArtwork>
  );
}
