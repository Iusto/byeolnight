import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Star(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-gold`} x1="25" y1="18" x2="72" y2="84" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF1BC" />
          <stop offset=".43" stopColor="#FFD075" />
          <stop offset="1" stopColor="#C97A43" />
        </linearGradient>
        <radialGradient id={`${id}-gleam`}>
          <stop stopColor="#FFFBE7" />
          <stop offset=".34" stopColor="#FFE7A3" stopOpacity=".8" />
          <stop offset="1" stopColor="#FFDA91" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M50 7 62 35 92 39 69 59 76 89 50 73 24 89 30 59 8 39 38 35Z" fill={`url(#${id}-gold)`} />
      <path d="M50 7 50 49 38 35ZM8 39 50 49 30 59ZM50 49 50 73 24 89Z" fill="#FFF1B3" />
      <path d="M50 49 62 35 92 39ZM50 49 69 59 76 89Z" fill="#E09A49" />
      <path d="M50 7 52 45 62 35 50 49 27 80 47 49 13 40 49 46Z" fill="#FFF8CF" />
      <circle className="stella-art-glow" cx="50" cy="48" r="14" fill={`url(#${id}-gleam)`} />
    </IconArtwork>
  );
}
