import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Asteroid(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={id} x1="21" y1="18" x2="72" y2="84" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F0CCA8" />
          <stop offset=".36" stopColor="#C09278" />
          <stop offset=".68" stopColor="#82675F" />
          <stop offset="1" stopColor="#514D5C" />
        </linearGradient>
      </defs>

      <path d="M13 49L20 33 37 21 49 18 61 24 73 25 80 39 83 51 77 67 61 78 44 83 31 76 18 68Z"
        fill={`url(#${id})`} />
      <path d="M13 49L20 33 37 21 49 18 44 28 28 34 22 48 18 58Z" fill="#EDD0AE" />
      <path d="M49 18L61 24 73 25 67 33 52 29 44 28Z" fill="#CDA88F" />
      <path d="M13 49L24 53 32 67 44 73 44 83 31 76 18 68Z" fill="#886F70" />
      <path d="M61 78L70 60 83 51 77 67Z" fill="#655967" />
      <path d="M29 41L33 35 42 33 48 38 47 45 42 50 33 49Z" fill="#785E58" />
      <path d="M29 41L34 46 41 46 47 42 47 45 42 50 33 49Z" fill="#D8AD8F" />
      <path d="M55 50L62 46 68 48 69 55 62 61 54 58Z" fill="#705A5B" />
      <path d="M54 56L61 58 69 53 68 57 62 61 54 58Z" fill="#BD9785" />
      <path d="M32 58L38 55 42 58 39 62 33 62Z" fill="#93756C" />
      <path d="M76 16L80 12 86 14 85 20 80 22Z" fill="#B89C91" />
      <path d="M14 76L19 77 19 81 15 83 12 80Z" fill="#A18B86" />
    </IconArtwork>
  );
}
