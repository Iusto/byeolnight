import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function WhiteDwarf(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop stopColor="#DCF1FF" stopOpacity=".83" />
          <stop offset=".38" stopColor="#99D4E8" stopOpacity=".45" />
          <stop offset=".73" stopColor="#5C78AB" stopOpacity=".16" />
          <stop offset="1" stopColor="#4C6993" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-ice`} x1=".1" y1="0" x2=".8" y2="1">
          <stop stopColor="#FFFFFF" />
          <stop offset=".54" stopColor="#DDF8FF" />
          <stop offset="1" stopColor="#8AAEDC" />
        </linearGradient>
      </defs>

      <circle cx="50" cy="50" r="45" fill={`url(#${id}-halo)`} />
      <g stroke="#B1DCEA" strokeLinecap="round">
        <path d="M24 47A26 26 0 0 1 41 25M59 75A26 26 0 0 0 76 54" strokeWidth="1.8" />
        <path d="M15 48A35 35 0 0 1 24 27M76 73A35 35 0 0 0 84 58" strokeWidth="1.1" opacity=".62" />
      </g>
      <path d="M50 25L68 42L69 55L50 75L31 57L30 44Z" fill={`url(#${id}-ice)`} />
      <path d="M50 25L44 44L30 44ZM50 75L44 54L31 57Z" fill="#C4ECFA" />
      <path d="M50 25L57 43L68 42ZM50 75L57 54L69 55Z" fill="#96B9DE" />
      <path d="M30 44L44 44L44 54L31 57ZM57 43L68 42L69 55L57 54Z" fill="#ACCDE8" />
      <path className="stella-art-glow" d="M50 32L55 45L63 49L55 53L50 67L46 54L37 49L46 44Z" fill="#FBFFFF" />
    </IconArtwork>
  );
}
