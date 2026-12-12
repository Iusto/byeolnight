import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Neptune(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-ocean`} cx="29%" cy="24%" r="84%">
          <stop stopColor="#79B1F6" />
          <stop offset=".43" stopColor="#487DDB" />
          <stop offset=".76" stopColor="#3A5CB4" />
          <stop offset="1" stopColor="#2A345F" />
        </radialGradient>
        <clipPath id={`${id}-limb`}><circle cx="50" cy="50" r="37" /></clipPath>
      </defs>

      <circle cx="50" cy="50" r="37" fill={`url(#${id}-ocean)`} />
      <g clipPath={`url(#${id}-limb)`}>
        <path d="M12 37C28 42 53 36 80 24C63 37 33 46 10 42Z" fill="#729EEB" opacity=".76" />
        <path d="M10 59C28 65 57 61 73 50Q82 44 90 46L90 53Q82 51 75 57C58 70 29 73 12 67Z"
          fill="#344C9A" />
        <path d="M15 63C30 64 40 62 43 57C47 49 62 46 70 49C76 50 80 48 86 43
                 C80 52 75 54 68 53C57 51 52 55 48 60C41 68 25 67 15 63Z" fill="#ADC8EF" />
        <path d="M48 60C48 55 55 51 63 51C69 50 72 53 70 57C67 61 61 64 55 64C50 64 47 63 48 60Z"
          fill="#263F84" />
        <path d="M52 69C62 69 72 64 79 58" stroke="#7599DE" strokeWidth="2" strokeLinecap="round" />
      </g>
      <path d="M16 39A37 37 0 0 1 46 14" stroke="#A5CFF3" strokeWidth="1.8" strokeLinecap="round" />
    </IconArtwork>
  );
}
