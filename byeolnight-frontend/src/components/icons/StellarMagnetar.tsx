import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarMagnetar(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-field`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FFE4AE" />
          <stop offset=".3" stopColor="#FF8A7E" />
          <stop offset=".69" stopColor="#D6598C" />
          <stop offset="1" stopColor="#F99C8D" />
        </linearGradient>
        <radialGradient id={`${id}-core`} cx=".38" cy=".3" r=".77">
          <stop stopColor="#EDF6FF" />
          <stop offset=".35" stopColor="#9CA5F5" />
          <stop offset=".75" stopColor="#6261AD" />
          <stop offset="1" stopColor="#38345E" />
        </radialGradient>
      </defs>

      <g transform="rotate(-14 50 50)">
        {/* 양쪽 극에서 시작해 맞은편 극으로 돌아오는 자기장 */}
        <path d="M50 36C29 4 6 20 8 48C10 73 29 86 50 64C73 88 93 70 92 47C91 20 70 5 50 36Z"
          stroke={`url(#${id}-field)`} strokeWidth="4.3" />
        <path d="M50 36C33 16 20 28 21 48C22 66 34 75 50 64C66 76 80 65 79 48C77 28 66 18 50 36Z"
          stroke="#DE7397" strokeWidth="2.3" />
        <path d="M14 33Q11 39 12 46M86 60Q83 69 76 72" stroke="#FFCE9E" strokeWidth="2" strokeLinecap="round" />
        <circle cx="50" cy="50" r="15" fill={`url(#${id}-core)`} stroke="#C4A8E6" strokeWidth="1.5" />
        <path d="M48 36L53 35L48 45L54 44L49 54L50 47L44 48Z" fill="#FFEADA" />
        <path className="stella-art-glow" d="M47 35L50 29L53 35ZM47 65L50 71L53 65Z" fill="#FFB195" />
      </g>
    </IconArtwork>
  );
}
