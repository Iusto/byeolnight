import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Venus(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-clouds`} cx="27%" cy="24%" r="82%">
          <stop stopColor="#FFF4CF" />
          <stop offset=".45" stopColor="#F8D390" />
          <stop offset=".78" stopColor="#D6A669" />
          <stop offset="1" stopColor="#987055" />
        </radialGradient>
        <clipPath id={`${id}-limb`}><circle cx="50" cy="50" r="37" /></clipPath>
      </defs>

      <circle cx="50" cy="50" r="37" fill={`url(#${id}-clouds)`} />
      <g clipPath={`url(#${id}-limb)`}>
        <path d="M10 26C29 15 43 23 54 34C65 45 74 47 89 40C73 54 56 46 47 38C36 29 24 24 10 30Z"
          fill="#FFF0C0" />
        <path d="M7 38C25 27 38 36 51 48C67 62 80 61 94 51C80 68 61 67 47 54C33 41 24 34 7 44Z"
          fill="#FFF0CA" />
        <path d="M8 52C26 39 36 47 50 60C61 72 77 76 89 66C73 83 56 72 44 62C28 47 23 48 8 58Z"
          fill="#DDAF75" />
        <path d="M10 57C24 47 37 52 46 61C36 56 26 52 12 62Z" fill="#FBE0A1" />
      </g>
      <path d="M16 43A37 37 0 0 1 51 14" stroke="#FFF3CC" strokeWidth="2.1" strokeLinecap="round" />
    </IconArtwork>
  );
}
