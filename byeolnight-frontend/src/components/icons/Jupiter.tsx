import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Jupiter(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-gas`} cx="31%" cy="25%" r="80%">
          <stop stopColor="#FAE5BB" />
          <stop offset=".5" stopColor="#DFB58B" />
          <stop offset="1" stopColor="#8B695F" />
        </radialGradient>
        <linearGradient id={`${id}-shade`} x1="18" y1="29" x2="87" y2="69" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F374D" stopOpacity="0" />
          <stop offset=".62" stopColor="#4F374D" stopOpacity="0" />
          <stop offset="1" stopColor="#4F374D" stopOpacity=".48" />
        </linearGradient>
        <clipPath id={`${id}-limb`}><ellipse cx="50" cy="50" rx="42" ry="38" /></clipPath>
      </defs>

      <ellipse cx="50" cy="50" rx="42" ry="38" fill={`url(#${id}-gas)`} />
      <g clipPath={`url(#${id}-limb)`}>
        <path d="M7 22Q40 35 91 29L95 35Q41 44 7 29Z" fill="#B48476" />
        <path d="M6 34C22 38 31 42 41 40C51 38 55 44 67 41Q81 40 94 36L95 44
                 C83 48 73 50 61 48C49 46 47 51 37 47C29 44 19 48 5 41Z" fill="#AD705A" />
        <path d="M6 43Q37 55 55 50C69 48 79 52 94 45L95 53Q51 63 6 51Z" fill="#F4DDB0" />
        <path d="M4 55C21 59 35 62 49 58C61 54 68 63 77 58L94 54L94 64
                 Q81 67 73 65C60 62 54 71 44 68Q22 68 4 62Z" fill="#B98364" />
        <path d="M7 69Q44 80 91 69L87 77Q41 87 5 73Z" fill="#DDC2A0" />
        <ellipse cx="62" cy="61" rx="14" ry="6.7" transform="rotate(-8 62 61)" fill="#F2C29B" />
        <ellipse cx="62" cy="61" rx="10.6" ry="4.6" transform="rotate(-8 62 61)" fill="#B75748" />
        <path d="M56 61Q61 57 67 60Q64 59 60 62Z" fill="#D98065" />
        <ellipse cx="50" cy="50" rx="42" ry="38" fill={`url(#${id}-shade)`} />
      </g>
    </IconArtwork>
  );
}
