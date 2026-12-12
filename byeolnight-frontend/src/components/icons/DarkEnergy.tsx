import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function DarkEnergy(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-volume`} cx=".49" cy=".53" r=".62">
          <stop stopColor="#302552" />
          <stop offset=".64" stopColor="#64408F" stopOpacity=".78" />
          <stop offset="1" stopColor="#A160A7" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-mesh`} x1="9" y1="80" x2="78" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9284EB" />
          <stop offset=".42" stopColor="#CA8FE3" />
          <stop offset=".76" stopColor="#F3BAD2" />
          <stop offset="1" stopColor="#FFD8B1" />
        </linearGradient>
      </defs>

      <g transform="translate(5 5) scale(.9) rotate(-13 50 50)">
        <path d="M14 12Q49 30 86 12Q70 49 88 86Q53 68 12 88Q29 49 14 12Z" fill={`url(#${id}-volume)`} />
        {/* 격자 한 칸의 너비가 바깥으로 갈수록 커진다. */}
        <g stroke={`url(#${id}-mesh)`} strokeLinecap="round">
          <path d="M13 13Q48 31 85 13M14 13Q29 50 13 87M86 13Q70 51 87 86M13 87Q49 69 87 86"
            strokeWidth="2" opacity=".82" />
          <path d="M33 20Q47 48 32 80M67 20Q53 50 67 80M22 34Q48 47 79 32M21 67Q49 53 79 66" strokeWidth="3.3" />
          <path d="M50 23v54M22 50h56" strokeWidth="1.6" opacity=".72" strokeDasharray="3 5" />
        </g>
        <g className="stella-art-glow">
          <path d="M13 6l1.8 4.5L21 13l-6 2-2 5-2-5-5-2 5-2Z" fill="#B8CCFF" />
          <path d="M86 4l2.4 6.4L96 13l-7.4 2.4L86 22l-2.4-6.4L77 13l6.8-2.6Z" fill="#FFE2C7" />
          <path d="M87 79l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#FFBBD5" />
          <path d="M13 80l2.2 4.8L21 87l-5.8 2.2L13 95l-2-5.8L5 87l5.8-2.2Z" fill="#C8B8FF" />
        </g>
      </g>
    </IconArtwork>
  );
}
