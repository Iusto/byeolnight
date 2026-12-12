import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function BlackHole(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-corona`}>
          <stop offset=".38" stopColor="#271122" />
          <stop offset=".59" stopColor="#E37255" stopOpacity=".42" />
          <stop offset=".78" stopColor="#854367" stopOpacity=".26" />
          <stop offset="1" stopColor="#653A60" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-plasma`} x1="5" y1="55" x2="95" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9B5A89" />
          <stop offset=".19" stopColor="#EA916D" />
          <stop offset=".43" stopColor="#FFF2B9" />
          <stop offset=".62" stopColor="#FFC484" />
          <stop offset=".82" stopColor="#D06C75" />
          <stop offset="1" stopColor="#79466D" />
        </linearGradient>
      </defs>

      <g transform="rotate(-12 50 51)">
        <ellipse cx="51" cy="51" rx="46" ry="41" fill={`url(#${id}-corona)`} />
        {/* 원반의 뒷면이 그림자 위쪽으로 휘어 올라간다. */}
        <path d="M5 56C17 51 22 51 25 43C30 25 39 16 52 16C65 15 76 26 78 44C79 49 87 48 96 48L88 54L15 60Z"
          fill={`url(#${id}-plasma)`} />
        <path d="M26 45C31 30 37 21 48 19M60 19Q72 24 75 38" stroke="#FFE9AD" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="51" cy="49" rx="21" ry="24" fill="#070914" />
        <path d="M29 55C29 70 39 78 52 78C65 78 75 69 76 55Z" fill="#090B18" />
        <path d="M30 51C31 32 39 23 51 23C64 23 72 34 73 47" stroke="#FFE4AB" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M28 57C33 71 44 78 56 76C66 75 72 69 76 57C74 71 66 79 55 80C42 81 32 72 28 57Z"
          fill="#B46E88" />
        <path d="M3 55C15 51 26 50 41 53C59 57 77 54 96 46C86 56 65 62 48 62C32 62 23 55 3 58Z"
          fill={`url(#${id}-plasma)`} />
        <path d="M13 60C29 58 41 67 59 63C70 61 77 58 84 57M18 47C27 43 29 32 36 26"
          stroke="#E59174" strokeWidth="1.3" strokeLinecap="round" />
        <path className="stella-art-glow" d="M11 55C29 55 40 61 56 59C68 59 82 55 91 51"
          stroke="#FFF1CA" strokeWidth="1.8" strokeLinecap="round" />
      </g>
    </IconArtwork>
  );
}
