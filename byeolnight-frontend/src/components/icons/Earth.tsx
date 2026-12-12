import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Earth(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-ocean`} cx="30%" cy="24%" r="80%">
          <stop stopColor="#91DAF1" />
          <stop offset=".44" stopColor="#459ACD" />
          <stop offset=".77" stopColor="#2E69A8" />
          <stop offset="1" stopColor="#253D70" />
        </radialGradient>
        <linearGradient id={`${id}-land`} x1="26" y1="26" x2="68" y2="70" gradientUnits="userSpaceOnUse">
          <stop stopColor="#CFDA9F" />
          <stop offset=".48" stopColor="#8FC29A" />
          <stop offset="1" stopColor="#558A76" />
        </linearGradient>
        <clipPath id={`${id}-limb`}><circle cx="50" cy="50" r="38" /></clipPath>
      </defs>

      <circle cx="50" cy="50" r="38" fill={`url(#${id}-ocean)`} />
      <g clipPath={`url(#${id}-limb)`}>
        <path d="M25 26L32 20 38 18 42 19 38 23 31 26 29 30Z
                 M42 33L45 28 49 28 52 22 55 20 56 25 53 30 59 28 63 21 68 18 72 20 82 29 89 34
                 85 44 79 43 74 48 71 55 67 49 66 44 61 45 55 38 52 41 48 37 44 38 40 37Z
                 M33 40L42 37 50 40 54 43 55 49 60 50 64 49 61 56 55 61 53 69 48 76 43 78 40 73 40 66
                 36 60 36 54 29 53 26 48 28 43Z M61 64L63 62 62 69 59 71Z"
          fill={`url(#${id}-land)`} />
        <path d="M29 43L35 40 43 40 49 42 52 46 44 45 39 48 32 46 28 48Z" fill="#DECA91" />
        <path d="M10 36C20 28 25 29 31 31C24 30 20 34 16 36Z
                 M50 21C59 16 73 20 79 24C68 22 63 20 53 24Z
                 M17 61C22 58 27 60 31 64C25 62 19 63 16 65Z
                 M57 75C64 68 71 72 76 65C75 72 69 74 64 74L57 78Z" fill="#E8F5EF" opacity=".91" />
      </g>
      <path d="M14 40A38 38 0 0 1 50 12" stroke="#BCECF0" strokeWidth="2" strokeLinecap="round" />
    </IconArtwork>
  );
}
