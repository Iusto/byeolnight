import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StringTheory(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-silk`} x1="13" y1="77" x2="85" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B4628C" />
          <stop offset=".27" stopColor="#F3AF88" />
          <stop offset=".49" stopColor="#FFF0BF" />
          <stop offset=".73" stopColor="#F2B979" />
          <stop offset="1" stopColor="#D481A7" />
        </linearGradient>
        <linearGradient id={`${id}-harmonic`} x1="20" y1="71" x2="84" y2="24" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EDC2CE" />
          <stop offset=".34" stopColor="#AD74B5" />
          <stop offset=".68" stopColor="#8A85CF" />
          <stop offset="1" stopColor="#F3B3D3" />
        </linearGradient>
      </defs>

      <path d="M13 76C22 52 4 33 22 28C44 21 62 79 76 65C87 54 71 38 86 21"
        stroke={`url(#${id}-harmonic)`} strokeWidth="3.8" strokeLinecap="round" />
      <path d="M13 76C35 89 59 88 46 55C31 19 53 6 86 21C57 15 42 24 52 51C68 91 42 98 13 76Z"
        fill={`url(#${id}-silk)`} />
      <path d="M13 76C32 60 52 73 63 65C79 53 54 36 66 29C71 25 80 26 86 21"
        stroke="#C397D4" strokeWidth="4.8" strokeLinecap="round" />
      <path d="M13 76C32 60 52 73 63 65M66 29C71 25 80 26 86 21"
        stroke="#F9D9E8" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M19 84Q32 93 42 92M54 12Q66 7 78 12" stroke="#D094AA" strokeWidth="1.5"
        opacity=".7" strokeLinecap="round" />
      <g fill="#FFE7AF">
        <circle cx="13" cy="76" r="3.6" />
        <circle cx="86" cy="21" r="3.6" />
      </g>
      <path className="stella-art-glow" d="M48 44Q49 48 54 49Q49 50 48 55Q47 50 42 49Q47 48 48 44Z" fill="#FFF4D0" />
    </IconArtwork>
  );
}
