import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function CosmicVortex(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-plume`} x1="21" y1="22" x2="81" y2="72" gradientUnits="userSpaceOnUse">
          <stop stopColor="#89FFF1" />
          <stop offset=".36" stopColor="#69BDC8" />
          <stop offset=".67" stopColor="#9B87CD" />
          <stop offset="1" stopColor="#664283" />
        </linearGradient>
        <radialGradient id={`${id}-throat`} cx=".58" cy=".4" r=".62">
          <stop stopColor="#071527" />
          <stop offset=".38" stopColor="#17344D" />
          <stop offset=".63" stopColor="#675A9D" />
          <stop offset="1" stopColor="#B1ADB9" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform="rotate(-20 51 51)">
        <path d="M7 47C12 25 34 14 56 16C75 17 87 26 94 38C78 36 76 46 67 57C59 67 48 74 55 86C57 89 62 91 67 90C55 98 39 92 36 80C33 69 22 68 15 62C9 58 6 53 7 47Z"
          fill={`url(#${id}-plume)`} />
        <path d="M10 44C21 24 54 17 78 26C88 30 91 35 90 41C88 53 65 63 39 62C18 61 6 54 10 44Z"
          fill={`url(#${id}-throat)`} />
        <path d="M8 48C9 36 22 26 42 22C23 31 16 40 21 46C30 57 60 53 73 43C65 57 43 63 26 60C14 58 6 54 8 48Z" fill="#C2F6E5" />
        <path d="M23 65C38 72 61 66 70 59C62 72 46 76 48 83C41 81 37 76 36 73C30 71 26 69 23 65Z"
          fill="#B49BCD" />
        <path d="M46 46C51 34 70 32 72 37C75 43 58 51 46 50C51 49 58 45 59 42C55 41 49 44 46 46Z" fill="#6E8BAA" />
        <path d="M17 32Q33 17 59 19M34 77Q40 89 49 90" stroke="#DFF9DF" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </IconArtwork>
  );
}
