import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Uranus(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={id} cx="29%" cy="24%" r="83%">
          <stop stopColor="#C7F6DF" />
          <stop offset=".46" stopColor="#82D8D6" />
          <stop offset=".8" stopColor="#4C9EB2" />
          <stop offset="1" stopColor="#345C81" />
        </radialGradient>
      </defs>

      {/* 고리의 먼 쪽은 행성 뒤로 가려진다. */}
      <g transform="rotate(14 50 50)">
        <path d="M50 5C39 5 32 25 32 50S39 95 50 95" stroke="#80C3C6" strokeWidth="3.2" />
        <path d="M50 9C41 9 36 29 36 50S41 91 50 91" stroke="#6298A5" strokeWidth="1.2" />
      </g>
      <circle cx="50" cy="50" r="31" fill={`url(#${id})`} />
      <path d="M22 42C30 35 37 30 49 27C42 33 32 38 22 46Z" fill="#AFEBDA" opacity=".75" />
      <path d="M27 68C41 67 65 58 80 43C74 59 43 74 31 73Z" fill="#6BBAC3" opacity=".65" />
      <g transform="rotate(14 50 50)" strokeLinecap="round">
        <path d="M50 95C61 95 68 75 68 50S61 5 50 5" stroke="#C3F3E8" strokeWidth="3" />
        <path d="M50 91C59 91 64 71 64 50S59 9 50 9" stroke="#689AA9" strokeWidth="1.2" />
      </g>
    </IconArtwork>
  );
}
