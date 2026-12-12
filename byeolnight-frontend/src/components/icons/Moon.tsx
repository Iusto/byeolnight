import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Moon(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-silver`} x1="15" y1="23" x2="70" y2="87" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF5DD" />
          <stop offset=".46" stopColor="#DFE1E7" />
          <stop offset="1" stopColor="#9CAACB" />
        </linearGradient>
        <radialGradient id={`${id}-night`} cx=".28" cy=".7" r=".8">
          <stop stopColor="#7D88AD" stopOpacity=".55" />
          <stop offset="1" stopColor="#67739C" stopOpacity=".06" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="39" fill={`url(#${id}-night)`} />
      <path d="M57 10a40 40 0 1 0 30 57c-17 10-38 3-46-12-8-16-2-34 16-45Z" fill={`url(#${id}-silver)`} />
      <path d="M55 11C35 19 28 39 35 56c7 16 26 24 47 16-16 16-42 12-54-3-15-18-12-49 27-58Z" fill="#EFF0E7" opacity=".32" />
      <ellipse cx="28" cy="55" rx="7.5" ry="9" transform="rotate(-24 28 55)" fill="#9BA7C1" />
      <path d="M22 54c0-5 3-8 6-8" stroke="#FAF3DE" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="48" cy="78" rx="6" ry="3.5" transform="rotate(16 48 78)" fill="#939DB8" />
      <circle cx="30" cy="34" r="3.1" fill="#ACB5CA" />
      <path className="stella-art-glow" d="M75 19q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Z" fill="#F7ECCA" />
    </IconArtwork>
  );
}
