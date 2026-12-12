import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function NeutronStar(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-crust`} cx=".32" cy=".27" r=".8">
          <stop stopColor="#CBF0FF" />
          <stop offset=".28" stopColor="#81C8EF" />
          <stop offset=".68" stopColor="#436CA2" />
          <stop offset="1" stopColor="#23385C" />
        </radialGradient>
        <linearGradient id={`${id}-axis`} x1="50" y1="7" x2="50" y2="93" gradientUnits="userSpaceOnUse">
          <stop stopColor="#CCEFFF" />
          <stop offset=".5" stopColor="#68AECB" />
          <stop offset="1" stopColor="#728FDD" />
        </linearGradient>
      </defs>

      <g transform="rotate(-13 50 50)">
        <path d="M50 7V93" stroke={`url(#${id}-axis)`} strokeWidth="3" strokeLinecap="round" />
        <path d="M44 17Q50 20 56 17M44 83Q50 80 56 83" stroke="#B2D8EE" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="50" cy="50" rx="30" ry="25" fill={`url(#${id}-crust)`} stroke="#94C9E9" strokeWidth="1.5" />
        <path d="M24 46C26 36 35 30 46 28C38 32 40 37 34 39C30 40 28 43 24 46Z" fill="#B4E5F4" opacity=".85" />
        <path d="M24 53Q35 64 52 65" stroke="#6B9FC4" strokeWidth="2" strokeLinecap="round" />

        {/* 잘린 단면 안쪽으로 압축된 층과 핵 */}
        <path d="M50 50L76 37A30 25 0 0 1 76 63Z" fill="#243C62" stroke="#9AD9EF" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M50 50L69 40Q76 49 69 60Z" fill="#6897C1" />
        <path d="M50 50L63 43Q67 50 63 56Z" fill="#A0CFE6" />
        <ellipse cx="50" cy="50" rx="5.5" ry="4.8" fill="#EDFDFC" />
      </g>
      <path d="M14 43Q10 51 15 58M85 40Q91 48 87 56" stroke="#6DA3C7" strokeWidth="1.8" strokeLinecap="round" />
    </IconArtwork>
  );
}
