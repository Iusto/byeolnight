import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Sun(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-surface`} cx=".33" cy=".29" r=".76">
          <stop stopColor="#FFF3A7" />
          <stop offset=".46" stopColor="#FFD06C" />
          <stop offset=".8" stopColor="#F99B46" />
          <stop offset="1" stopColor="#DD653D" />
        </radialGradient>
        <radialGradient id={`${id}-corona`}>
          <stop offset=".48" stopColor="#F9AC56" stopOpacity=".65" />
          <stop offset="1" stopColor="#EB784D" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="51" r="46" fill={`url(#${id}-corona)`} />
      <path d="m50 3 3 13-3 4-3-4Zm29 10-6 13-4 1 1-5Zm16 25-13 5-4-1 2-4Zm0 27-15-1-3-4 5-1ZM79 88 68 77l-1-4 5 1ZM51 97l-4-14 3-4 4 4ZM21 88l5-14 5-1-1 6ZM4 63l15-5 4 2-3 4ZM6 34l15 3 2 5-5-1Zm16-22 11 9v6l-4-2Z" fill="#F3B564" />
      <circle cx="50" cy="51" r="29" fill={`url(#${id}-surface)`} />
      <path d="M26 43c5-12 13-18 23-18M28 47c2-4 4-7 7-9m27 28c4-2 7-5 9-9" stroke="#FFF0AC" strokeWidth="2" strokeLinecap="round" opacity=".75" />
      <path d="M65 29c8-14 15-8 11 0-2 4-3 6-3 9" stroke="#FFB868" strokeWidth="3" strokeLinecap="round" />
      <g className="stella-art-glow" fill="#CF733D">
        <ellipse cx="38" cy="58" rx="3.5" ry="2.2" transform="rotate(-28 38 58)" />
        <circle cx="42.8" cy="54" r="1.4" />
      </g>
    </IconArtwork>
  );
}
