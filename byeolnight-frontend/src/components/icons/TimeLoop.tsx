import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function TimeLoop(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-dial`} cx=".4" cy=".3" r=".74">
          <stop stopColor="#52496D" />
          <stop offset=".75" stopColor="#252441" />
          <stop offset="1" stopColor="#141A32" />
        </radialGradient>
        <linearGradient id={`${id}-ribbon`} x1="23" y1="15" x2="76" y2="85" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF0C6" />
          <stop offset=".34" stopColor="#E9BB92" />
          <stop offset=".65" stopColor="#D899C1" />
          <stop offset="1" stopColor="#A594EF" />
        </linearGradient>
      </defs>

      <circle cx="53" cy="49" r="32" fill={`url(#${id}-dial)`} stroke="#9A86B4" strokeWidth="2" />
      <path d="M53 22v4M80 49h-4M53 76v-4M26 49h4" stroke="#E2C9C9" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M37 66l2-2M69 32l-2 2M69 66l-2-2M37 32l2 2"
        stroke="#9E91BB" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M53 32v17l13 8" stroke="#FFF2CE" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="53" cy="49" r="3.9" fill="#F7CCA2" />

      {/* 되감기 화살표가 시계 바깥을 반시계 방향으로 감싼다. */}
      <path d="M32 80C51 93 77 84 85 63C94 40 79 16 55 14C39 12 24 21 18 35"
        stroke={`url(#${id}-ribbon)`} strokeWidth="7" strokeLinecap="round" />
      <path d="M10 26L15 47L34 35L21 34Z" fill="#FFE4B5" />
      <path d="M26 76l-4-5m-3-6-2-6" stroke="#A392D3" strokeWidth="4" strokeLinecap="round" />
    </IconArtwork>
  );
}
