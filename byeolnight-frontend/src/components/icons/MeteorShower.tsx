import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function MeteorShower(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-streak`} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#FFE1A3" />
          <stop offset=".27" stopColor="#FAA485" />
          <stop offset=".62" stopColor="#A88DD5" />
          <stop offset="1" stopColor="#889BCB" stopOpacity=".16" />
        </linearGradient>
        <radialGradient id={`${id}-ember`}>
          <stop stopColor="#FFEDB9" />
          <stop offset=".28" stopColor="#FFCC93" />
          <stop offset="1" stopColor="#FFB588" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g fill={`url(#${id}-streak)`}>
        <path d="M14 51Q27 37 59 15 41 31 20 54q-4 4-6 0Z" />
        <path d="M26 70Q49 46 89 17 62 42 33 74q-5 6-8 2-2-2 1-6Z" />
        <path d="M54 77q14-16 38-33L61 80q-4 4-7 1Z" />
      </g>
      <path d="m15 53 12-11m2 31 28-25m1 31 13-12" stroke="#FFE3B7" strokeWidth="2" strokeLinecap="round" />
      <g className="stella-art-glow" fill={`url(#${id}-ember)`}>
        <circle cx="17" cy="53" r="8" />
        <circle cx="29" cy="74" r="13" />
        <circle cx="57" cy="79" r="8" />
      </g>
      <g fill="#FFF4C9">
        <circle cx="17" cy="53" r="3.2" />
        <circle cx="29" cy="74" r="4.7" />
        <circle cx="57" cy="79" r="3.4" />
      </g>
      <path d="M17 26h.2M72 84h.2M74 14h.2" stroke="#C6C4E7" strokeWidth="1.8" strokeLinecap="round" />
    </IconArtwork>
  );
}
