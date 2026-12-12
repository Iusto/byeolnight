import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function GalaxySpiral(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop stopColor="#FFD6AD" stopOpacity=".85" />
          <stop offset=".24" stopColor="#DB9BAD" stopOpacity=".7" />
          <stop offset=".62" stopColor="#655698" stopOpacity=".45" />
          <stop offset="1" stopColor="#515194" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-stars`} x1="17" y1="75" x2="80" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#808BD4" />
          <stop offset=".36" stopColor="#CFADE7" />
          <stop offset=".58" stopColor="#FFE1BA" />
          <stop offset=".83" stopColor="#BDA0D6" />
          <stop offset="1" stopColor="#8391C6" />
        </linearGradient>
        <path id={`${id}-arm`} d="M49 54C60 58 70 48 69 39C68 25 52 18 37 21C23 24 13 36 10 54C8 37 18 18 35 12C56 5 78 15 82 33C86 52 73 68 59 68C49 68 44 63 44 58C44 56 46 54 49 54Z" />
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${id}-halo)`} />
      <g fill={`url(#${id}-stars)`}>
        <use href={`#${id}-arm`} />
        <use href={`#${id}-arm`} transform="rotate(180 50 50)" />
      </g>
      <g fill="none" stroke="#EEE0F1" strokeLinecap="round" opacity=".75">
        <path d="M16 35Q22 22 38 17M77 32Q80 44 72 52M83 66Q78 77 64 83" strokeWidth="1.7" />
        <path d="M20 64l.2.4M24 69l.2.3M28 73l.1.1M67 18l.2.1M63 16l.2.1M58 15h.2" strokeWidth="2" />
      </g>
      <ellipse cx="50" cy="50" rx="8.4" ry="6" transform="rotate(-29 50 50)" fill="#FFF0C5" />
      <circle className="stella-art-glow" cx="50" cy="50" r="3.6" fill="#FFFBE9" />
    </IconArtwork>
  );
}
