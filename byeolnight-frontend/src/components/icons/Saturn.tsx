import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Saturn(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-planet`} cx=".30" cy=".28" r=".78">
          <stop stopColor="#FFF1C8" />
          <stop offset=".49" stopColor="#E8C58B" />
          <stop offset=".79" stopColor="#BE975F" />
          <stop offset="1" stopColor="#816A61" />
        </radialGradient>
        <linearGradient id={`${id}-rings`} x1="5" y1="53" x2="95" y2="53" gradientUnits="userSpaceOnUse">
          <stop stopColor="#AB8D72" />
          <stop offset=".25" stopColor="#F5DCAB" />
          <stop offset=".61" stopColor="#FFF2CD" />
          <stop offset="1" stopColor="#BFA07E" />
        </linearGradient>
        <clipPath id={`${id}-disc`}>
          <circle cx="50" cy="49" r="27" />
        </clipPath>
      </defs>
      <g transform="rotate(-16 50 49)">
        <ellipse cx="50" cy="49" rx="45" ry="11.8" stroke={`url(#${id}-rings)`} strokeWidth="6.5" />
        <circle cx="50" cy="49" r="27" fill={`url(#${id}-planet)`} />
        <g clipPath={`url(#${id}-disc)`}>
          <path d="M22 37q25 5 55 0M19 45q29 6 60 0" stroke="#B58D65" strokeWidth="3.2" opacity=".54" />
          <path d="M21 40q29 5 56 0M26 64q22 5 46 0" stroke="#FFE7BA" strokeWidth="1.8" opacity=".82" />
          <path d="M23 51q24 11 55 3" stroke="#755B4D" strokeWidth="6" opacity=".43" />
        </g>
        <path d="M5 49a45 11.8 0 0 0 90 0" stroke={`url(#${id}-rings)`} strokeWidth="6.5" />
        <path d="M6 51c4 8 34 12 62 10 13-1 22-4 26-7" stroke="#876D63" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M9 52c7 6 21 8 38 8" stroke="#FFF4D6" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </IconArtwork>
  );
}
