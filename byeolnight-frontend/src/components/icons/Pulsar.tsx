import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Pulsar(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-beam`} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#7098F5" stopOpacity=".3" />
          <stop offset=".48" stopColor="#61CEFF" />
          <stop offset="1" stopColor="#E2FEFF" />
        </linearGradient>
        <radialGradient id={`${id}-core`} cx=".37" cy=".31" r=".75">
          <stop stopColor="#FFFFFF" />
          <stop offset=".39" stopColor="#9EFBF2" />
          <stop offset=".78" stopColor="#497DAA" />
          <stop offset="1" stopColor="#293A77" />
        </radialGradient>
      </defs>

      <g transform="rotate(38 50 50)">
        {/* 좁은 목에서 넓어지는 두 광속 */}
        <path d="M47 46L37 7Q50 1 63 7L53 46Z" fill={`url(#${id}-beam)`} />
        <path d="M47 46L37 7Q50 1 63 7L53 46Z" fill={`url(#${id}-beam)`} transform="rotate(180 50 50)" />
        <path d="M50 46L48 9L51 6L52 42ZM50 54L52 91L49 94L48 58Z" fill="#E0FAFF" opacity=".82" />
      </g>
      <g stroke="#81B8F6" strokeLinecap="round">
        <path d="M23 34Q15 43 17 53M16 28Q6 40 8 55M77 66Q85 57 83 47M84 72Q94 60 92 45" strokeWidth="2.8" />
      </g>
      <circle cx="50" cy="50" r="12.5" fill={`url(#${id}-core)`} stroke="#96DBED" strokeWidth="1.3" />
      <path className="stella-art-glow" d="M43 53C46 48 50 45 55 44C53 47 49 51 45 53Z" fill="#F4FFFF" />
    </IconArtwork>
  );
}
