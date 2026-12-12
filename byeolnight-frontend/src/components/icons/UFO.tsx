import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function UFO(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-canopy`} cx=".32" cy=".25" r=".85">
          <stop stopColor="#DCFFF6" />
          <stop offset=".32" stopColor="#6AE5E0" />
          <stop offset=".7" stopColor="#2688B5" />
          <stop offset="1" stopColor="#234B75" />
        </radialGradient>
        <linearGradient id={`${id}-hull`} x1="0%" y1="0%" x2="16%" y2="100%">
          <stop stopColor="#F8EEE1" />
          <stop offset=".48" stopColor="#B9BDDF" />
          <stop offset=".58" stopColor="#8286B7" />
          <stop offset="1" stopColor="#473A70" />
        </linearGradient>
        <linearGradient id={`${id}-beam`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="#91FFF1" stopOpacity=".8" />
          <stop offset="1" stopColor="#5AD4D8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="stella-art-glow" d="M41 61H59L77 91Q51 99 24 91Z" fill={`url(#${id}-beam)`} />
      <path d="M6 52Q9 45 28 41Q44 33 63 37Q82 39 94 48Q99 53 87 59Q66 69 42 68Q17 66 6 57Q3 55 6 52Z"
        fill={`url(#${id}-hull)`} />
      <path d="M8 54Q40 64 78 55Q92 52 95 50" stroke="#F6EBDE" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 46C25 32 32 19 46 16C62 13 73 25 74 39C65 47 44 52 26 46Z"
        fill={`url(#${id}-canopy)`} stroke="#A5F3E7" strokeWidth="1.8" />
      <path d="M33 34Q35 24 46 22" stroke="#E4FFF3" strokeWidth="3" strokeLinecap="round" />
      <path d="M28 48Q49 55 75 41" stroke="#495D86" strokeWidth="3" strokeLinecap="round" />
      <g fill="#FEDE9F">
        <ellipse cx="22" cy="57" rx="3.1" ry="1.8" />
        <ellipse cx="45" cy="60" rx="3.6" ry="2" />
        <ellipse cx="70" cy="57" rx="3.2" ry="1.7" />
      </g>
    </IconArtwork>
  );
}
