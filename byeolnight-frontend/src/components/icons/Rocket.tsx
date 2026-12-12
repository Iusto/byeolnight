import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Rocket(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-hull`} x1="33" y1="0" x2="66" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EBE8DA" />
          <stop offset=".32" stopColor="#FCF6D9" />
          <stop offset=".63" stopColor="#C1CDD8" />
          <stop offset="1" stopColor="#70839C" />
        </linearGradient>
        <linearGradient id={`${id}-flame`} x2=".2" y2="1">
          <stop stopColor="#FFF3B0" />
          <stop offset=".55" stopColor="#FABB72" />
          <stop offset="1" stopColor="#EC7868" stopOpacity=".58" />
        </linearGradient>
      </defs>
      <g transform="rotate(27 50 49)">
        <path className="stella-art-glow" d="M40 72q-1 12 7 20l1-7q2 8 4 12 7-13 7-25Z" fill={`url(#${id}-flame)`} />
        <path d="m46 73 3 12 3-5 2 3 1-10Z" fill="#FFF7CC" />
        <path d="M38 47Q21 59 23 78l16-10Zm24 0q16 12 15 31L61 68Z" fill="#D66C68" />
        <path d="m27 72 9-14-1 8Zm41-8 6 8-8-4Z" fill="#F3A087" />
        <path d="M50 5C37 18 30 37 33 55l5 14q12 6 24 0l5-14C70 37 63 18 50 5Z" fill={`url(#${id}-hull)`} />
        <path d="M50 5C43 12 39 18 36 25q13-6 28 0C61 18 56 11 50 5Z" fill="#E78170" />
        <path d="M49 10q-6 6-9 11l4-2 6-8Z" fill="#FFD2A3" />
        <circle cx="50" cy="39" r="9.5" fill="#67758C" />
        <circle cx="50" cy="39" r="6.5" fill="#72C8DC" />
        <path d="M46 38q1-4 5-4" stroke="#E9F5D9" strokeWidth="2" strokeLinecap="round" />
        <path d="m38 66 2 7q10 4 20 0l2-7q-12 4-24 0Z" fill="#576478" />
        <path d="M48 57q2-5 4 0l1 12-3 7-3-7Z" fill="#D46A66" />
      </g>
    </IconArtwork>
  );
}
