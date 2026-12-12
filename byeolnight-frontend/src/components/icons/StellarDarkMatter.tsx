import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarDarkMatter(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-field`}>
          <stop stopColor="#64598A" stopOpacity=".45" />
          <stop offset=".57" stopColor="#423A69" stopOpacity=".58" />
          <stop offset="1" stopColor="#526393" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-lens`} x1="15" y1="78" x2="66" y2="13" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5E6AA6" />
          <stop offset=".36" stopColor="#8FD8E2" />
          <stop offset=".66" stopColor="#E1F6FF" />
          <stop offset="1" stopColor="#9C8CD9" />
        </linearGradient>
      </defs>

      <ellipse cx="49" cy="50" rx="46" ry="43" fill={`url(#${id}-field)`} />
      {/* 배경 은하의 상이 보이지 않는 질량 양옆으로 길게 휘어진다. */}
      <g transform="rotate(-24 49 50)">
        <path d="M11 52C7 30 22 12 42 10C51 9 61 11 67 16C47 11 31 19 23 32C16 42 14 50 15 61Z"
          fill={`url(#${id}-lens)`} />
        <path d="M21 31C30 16 41 13 52 13M10 44C11 37 14 31 18 26"
          stroke="#D7FAFF" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M87 39C93 59 83 80 67 87C54 93 41 90 34 84C48 88 63 83 72 74C82 64 88 52 87 39Z"
          fill={`url(#${id}-lens)`} />
        <path d="M84 64C79 77 68 84 56 87" stroke="#EBCDFF" strokeWidth="2" strokeLinecap="round" />
        <path d="M23 65Q18 56 21 47M72 27Q79 30 82 38" stroke="#AB8AD6" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g fill="#F3CF9A">
        <path d="M34 52C36 48 40 45 44 45C48 44 48 46 45 48C42 51 39 52 34 52Z" />
        <ellipse cx="41.5" cy="48.5" rx="2.3" ry="1.2" fill="#FFF0CF" transform="rotate(-28 41.5 48.5)" />
        <ellipse cx="56" cy="55" rx="4" ry="2.5" transform="rotate(32 56 55)" />
        <circle cx="52" cy="40" r="2" />
      </g>
      <g fill="#DBE7FC">
        <circle cx="18" cy="24" r="1.8" />
        <circle cx="77" cy="18" r="1.5" />
        <circle cx="24" cy="79" r="1.4" />
      </g>
    </IconArtwork>
  );
}
