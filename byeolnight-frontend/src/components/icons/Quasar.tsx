import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Quasar(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-disc`} x1="0" y1="0" x2="1" y2=".7">
          <stop stopColor="#9D4860" />
          <stop offset=".32" stopColor="#FFB067" />
          <stop offset=".58" stopColor="#FFE6AD" />
          <stop offset=".78" stopColor="#F29A64" />
          <stop offset="1" stopColor="#A34C70" />
        </linearGradient>
        <linearGradient id={`${id}-jet`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#736DE8" stopOpacity=".52" />
          <stop offset=".5" stopColor="#A799F7" />
          <stop offset="1" stopColor="#FFE4B7" />
        </linearGradient>
      </defs>

      <g transform="rotate(13 50 56)">
        <path d="M48 58C46 74 50 81 46 96C53 88 57 73 52 58Z" fill="#AC86C7" />
        <ellipse cx="50" cy="56" rx="42" ry="13" fill={`url(#${id}-disc)`} />
        <ellipse cx="50" cy="55" rx="29" ry="7" fill="#A65B62" />
        <path d="M21 57C31 52 44 50 55 51C69 52 77 55 80 58C67 52 40 53 28 57Z" fill="#FFDEA1" />
        <path d="M43 55C48 44 45 38 49 31C54 23 49 15 56 3C54 15 62 18 57 32C54 40 58 48 56 56Z" fill={`url(#${id}-jet)`} />
        <path className="stella-art-glow" d="M48 56C51 47 48 42 52 34C55 28 53 23 55 18C55 26 58 28 55 36C52 44 55 48 52 56Z" fill="#FFF6D6" />
        <ellipse cx="50" cy="56" rx="6" ry="4" fill="#FFF6D1" />
        <path d="M15 60C31 68 68 69 84 60C73 72 31 75 15 60Z" fill="#D96F64" />
        <path d="M20 63C37 69 64 69 77 65" stroke="#FFD091" strokeWidth="1.7" strokeLinecap="round" />
      </g>
    </IconArtwork>
  );
}
