import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarAndromeda(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-disc`}>
          <stop stopColor="#FFF0BF" />
          <stop offset=".25" stopColor="#F7CDAC" />
          <stop offset=".53" stopColor="#C599B9" />
          <stop offset=".74" stopColor="#8A86C4" stopOpacity=".8" />
          <stop offset="1" stopColor="#657FBA" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-bulge`} x1=".1" y1=".1" x2=".85" y2=".8">
          <stop stopColor="#D2B3C3" />
          <stop offset=".5" stopColor="#FFF1C8" />
          <stop offset="1" stopColor="#CE937E" />
        </linearGradient>
      </defs>
      <g transform="rotate(-32 50 49)">
        <ellipse cx="50" cy="49" rx="49" ry="19" fill={`url(#${id}-disc)`} />
        <path d="M2 50C23 47 31 41 41 39C46 31 58 32 64 41C74 43 83 44 97 48C82 49 74 50 65 53C57 60 44 63 34 56C21 55 12 53 2 50Z"
          fill={`url(#${id}-disc)`} />
        <path d="M27 49C34 47 36 44 41 42C47 33 58 35 62 42C67 44 72 45 79 46C65 49 46 53 27 49Z"
          fill={`url(#${id}-bulge)`} />
        <path d="M4 51C27 55 40 52 54 49C69 46 82 44 95 48C77 48 66 50 52 54C35 59 19 57 4 51Z" fill="#684E70" />
        <path d="M13 56Q34 62 60 54Q73 50 84 51" stroke="#E4B8AD" strokeWidth="1.7" strokeLinecap="round" />
        <ellipse className="stella-art-glow" cx="52" cy="43.5" rx="8" ry="3.6" fill="#FFF2C4" />
      </g>
      <path d="M19 23h.3m15-7h.3m45 60h.4m7-10h.2M40 83h.3"
        stroke="#B7BAD7" strokeLinecap="round" strokeWidth="2" />
    </IconArtwork>
  );
}
