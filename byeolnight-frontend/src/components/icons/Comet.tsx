import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Comet(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-tail`} x1="22" y1="72" x2="88" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF1AD" />
          <stop offset=".22" stopColor="#A9E6DE" />
          <stop offset=".6" stopColor="#70AFDB" />
          <stop offset="1" stopColor="#927FCC" stopOpacity=".28" />
        </linearGradient>
        <radialGradient id={`${id}-coma`}>
          <stop stopColor="#FFFCDF" />
          <stop offset=".32" stopColor="#FFD88E" />
          <stop offset=".62" stopColor="#F8B078" stopOpacity=".65" />
          <stop offset="1" stopColor="#FF9D7A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M13 69C27 45 48 49 66 37 77 30 84 20 92 8 86 31 70 53 45 65 33 71 26 81 18 81Z" fill={`url(#${id}-tail)`} />
      <path d="M21 69C42 54 65 55 83 35 70 57 46 70 25 78Z" fill="#85BBD8" opacity=".72" />
      <path d="M20 70c14-15 28-18 39-23 15-7 22-16 30-29-9 19-18 27-31 34-13 6-23 11-33 22Z" fill="#D6F4E2" />
      <circle className="stella-art-glow" cx="23" cy="72" r="21" fill={`url(#${id}-coma)`} />
      <path d="M14 70c2-7 9-11 14-7 5 3 4 10-1 14-5 5-12 5-14 0-1-2 0-4 1-7Z" fill="#FFE4A1" />
      <ellipse cx="22" cy="71" rx="7.2" ry="5.2" transform="rotate(-35 22 71)" fill="#FFFBE5" />
      <path d="M37 62c8-6 16-9 23-12" stroke="#FFF1BA" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="44" cy="77" r="1.4" fill="#A9CFDB" />
    </IconArtwork>
  );
}
