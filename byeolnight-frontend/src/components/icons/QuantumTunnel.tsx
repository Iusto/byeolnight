import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function QuantumTunnel(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-barrier`} x1="31" y1="47" x2="63" y2="55" gradientUnits="userSpaceOnUse">
          <stop stopColor="#319B96" />
          <stop offset=".31" stopColor="#24475D" />
          <stop offset=".73" stopColor="#282A5C" />
          <stop offset="1" stopColor="#69589D" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x2=".65" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#DFFFF1" />
          <stop offset=".4" stopColor="#7ADBC7" />
          <stop offset="1" stopColor="#2D798B" />
        </linearGradient>
        <radialGradient id={`${id}-particle`}>
          <stop stopColor="#FFF3C5" />
          <stop offset=".38" stopColor="#FFBC79" stopOpacity=".8" />
          <stop offset="1" stopColor="#F4AB78" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g transform="rotate(-16 50 50)">
        <path d="M30 22 62 29C73 34 72 66 62 71L30 78Z" fill={`url(#${id}-barrier)`} />
        <path d="M34 26 60 32M35 72 60 67" stroke="#6CB8B7" strokeOpacity=".55" strokeWidth="1.5" />
        <ellipse cx="31" cy="50" rx="12" ry="28" fill="#162C45" stroke={`url(#${id}-rim)`} strokeWidth="4" />
        <ellipse cx="32" cy="50" rx="7" ry="21" fill="#0D1E35" stroke="#427C89" strokeWidth="1.5" />
        <path d="M8 50H31" stroke="#91DFD9" strokeWidth="4" strokeLinecap="round" />
        <path d="M35 50H62" stroke="#A0DFD7" strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" />
        <ellipse cx="62" cy="50" rx="9" ry="21" fill="#262746" fillOpacity=".65" stroke="#A89CD9" strokeWidth="3" />
        <path d="M60 29C66 28 71 38 71 50" stroke="#E2D9FF" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M62 50H87" stroke="#FFCC96" strokeWidth="3.5" strokeLinecap="round" />
        <circle className="stella-art-glow" cx="87" cy="50" r="12" fill={`url(#${id}-particle)`} />
        <circle cx="87" cy="50" r="4.4" fill="#FFF0BE" />
      </g>
    </IconArtwork>
  );
}
