import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarSolarSystem(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-sun`} cx=".37" cy=".32" r=".72">
          <stop stopColor="#FFF9CC" />
          <stop offset=".47" stopColor="#FFD580" />
          <stop offset="1" stopColor="#F48D54" />
        </radialGradient>
        <linearGradient id={`${id}-jupiter`} x1="0" y1="0" x2=".65" y2="1">
          <stop stopColor="#FFE6B2" />
          <stop offset=".55" stopColor="#E7AF8C" />
          <stop offset="1" stopColor="#A36D78" />
        </linearGradient>
      </defs>
      <g transform="rotate(-24 36 55)">
        <g stroke="#87ACCA" strokeWidth="1.5" opacity=".59">
          <ellipse cx="36" cy="55" rx="19" ry="11" />
          <ellipse cx="36" cy="55" rx="32" ry="19" />
          <path d="M4 34C22 22 52 23 69 32C99 47 87 66 69 74C50 84 29 84 10 77" />
          <path d="M7 22C36 8 70 16 89 32C107 49 99 72 76 84C62 91 47 94 31 94" />
        </g>
        <circle cx="36" cy="55" r="16" fill="#F6AA5E" opacity=".2" />
        <circle cx="36" cy="55" r="11.8" fill={`url(#${id}-sun)`} />
        <circle cx="22" cy="62" r="3.4" fill="#E7B29F" />
        <circle cx="54" cy="39" r="5.4" fill="#6DC9DA" />
        <path d="M51 37q3-3 5-1l1 2-4 1Z" fill="#A8E5BD" />
        <circle cx="75" cy="39" r="8.2" fill={`url(#${id}-jupiter)`} />
        <path d="M68.8 37.8q6.2 2.8 13 .5" stroke="#B57473" strokeWidth="1.7" strokeLinecap="round" />
        <ellipse cx="73" cy="82" rx="11" ry="3.2" transform="rotate(12 73 82)" stroke="#DCBEDB" strokeWidth="2.3" />
        <circle cx="73" cy="82" r="5" fill="#D9C2EF" />
      </g>
    </IconArtwork>
  );
}
