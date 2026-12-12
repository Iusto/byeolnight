import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Mars(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-dust`} cx="31%" cy="25%" r="82%">
          <stop stopColor="#FFC49B" />
          <stop offset=".4" stopColor="#EA805B" />
          <stop offset=".76" stopColor="#BF5746" />
          <stop offset="1" stopColor="#713A42" />
        </radialGradient>
        <clipPath id={`${id}-limb`}><circle cx="50" cy="50" r="37" /></clipPath>
      </defs>

      <circle cx="50" cy="50" r="37" fill={`url(#${id}-dust)`} />
      <g clipPath={`url(#${id}-limb)`}>
        <path d="M36 15C45 11 58 11 68 17L60 19 54 18 49 21 44 20 38 21 32 19Z" fill="#F3E4CE" />
        <path d="M54 77C62 72 60 65 65 60C69 56 67 50 72 45C73 51 75 54 80 53L87 50
                 L88 68C79 67 79 74 70 74L63 80Z" fill="#954A46" />
        <path d="M15 47L25 46 32 42 39 42 43 39 52 37 47 41 42 42 38 46 33 45 28 49 19 50Z"
          fill="#A95645" />
        <path d="M20 51L29 50 34 47 39 47 44 43M32 42L33 39 38 37" stroke="#F0A177" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M43 85L49 82 54 82 58 80 62 82 66 86Z" fill="#D9BCA9" />
      </g>
      <ellipse cx="37" cy="61" rx="4.2" ry="3" transform="rotate(-26 37 61)" fill="#BD6C53" />
      <path d="M40 61Q37 66 34 63" stroke="#F3A77E" strokeWidth="1.4" strokeLinecap="round" />
    </IconArtwork>
  );
}
