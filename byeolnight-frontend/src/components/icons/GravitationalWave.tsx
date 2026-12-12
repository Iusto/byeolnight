import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function GravitationalWave(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-wave`} x1="0" y1=".5" x2="1" y2=".5">
          <stop stopColor="#5B8DB0" />
          <stop offset=".30" stopColor="#72DECF" />
          <stop offset=".72" stopColor="#B9F7D8" />
          <stop offset="1" stopColor="#61C3CF" />
        </linearGradient>
        <radialGradient id={`${id}-mass`} cx=".32" cy=".26" r=".83">
          <stop stopColor="#F4F7DC" />
          <stop offset=".32" stopColor="#9ADAD3" />
          <stop offset=".74" stopColor="#53849B" />
          <stop offset="1" stopColor="#2D476D" />
        </radialGradient>
      </defs>

      {/* 두 천체에서 오른쪽으로 번지는 파형 */}
      <path d="M8 60C13 70 28 74 38 64M9 43C16 30 30 28 39 36" stroke="#5E91A9" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 56C29 56 32 44 38 46S44 68 50 58S57 29 62 42S68 72 73 53S78 32 82 46S89 59 94 50"
        stroke={`url(#${id}-wave)`} strokeWidth="4.8" strokeLinecap="round" />
      <path d="M39 54C44 59 47 73 54 60S61 45 64 52M67 36C70 39 72 53 76 42S81 25 85 37"
        stroke="#5DB6BD" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M16 56Q19 41 31 41" stroke="#A6DCD4" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="18" cy="56" r="9" fill={`url(#${id}-mass)`} stroke="#9ADBCF" strokeWidth="1.3" />
      <circle cx="31" cy="40" r="6.1" fill={`url(#${id}-mass)`} />
      <path className="stella-art-glow" d="M17 52h.1M30 38h.1" stroke="#F2FFDE" strokeWidth="2.4" strokeLinecap="round" />
    </IconArtwork>
  );
}
