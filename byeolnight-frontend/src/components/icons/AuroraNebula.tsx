import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function AuroraNebula(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-curtain`} x1=".55" y1="0" x2=".42" y2="1">
          <stop stopColor="#A07CE1" stopOpacity="0" />
          <stop offset=".4" stopColor="#AA8BDD" stopOpacity=".68" />
          <stop offset=".74" stopColor="#73C8A5" />
          <stop offset="1" stopColor="#CCED9C" />
        </linearGradient>
        <linearGradient id={`${id}-fold`} x1="10" y1="48" x2="89" y2="51" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7ECBC1" />
          <stop offset=".35" stopColor="#D8EBA1" />
          <stop offset=".55" stopColor="#97DBC3" />
          <stop offset=".85" stopColor="#A596D9" />
          <stop offset="1" stopColor="#CEADDF" />
        </linearGradient>
      </defs>
      <path d="M9 32c12 7 21-7 29-14l-4 32c-9 4-17 11-25 6Zm33-17c14 20 23 13 34 1l-3 38c-10 9-18 15-31 0Zm37 7 12-12-3 33-11 12Z" fill={`url(#${id}-curtain)`} opacity=".58" />
      <path d="M9 27c8 13 17 11 25 4l9-9c8-6 15-4 19 5l-4 36c-4-8-9-9-16-4L28 69c-8 5-15 5-22-1Z" fill={`url(#${id}-curtain)`} />
      <path d="M60 18c3 16 10 23 18 21 7-1 11-9 15-13l-5 31c-10 17-26 26-36 12Z" fill={`url(#${id}-curtain)`} />
      <path d="M14 38 11 64m12-22-3 21m15-29-4 25m16-32-4 23m27-12-4 22m13-17-3 15" stroke="#B9E6BD" strokeWidth="1.3" strokeLinecap="round" opacity=".45" />
      <path d="M6 66c8 6 15 3 22-2l12-9c8-6 15-4 20 2 5 7 7 11 15 8-9 8-16 5-22-2-4-5-7-6-14-1L26 72c-8 5-15 5-21-1Z" fill={`url(#${id}-fold)`} />
      <path className="stella-art-glow" d="M46 75c8 4 16 3 24-1 8-5 14-11 20-23-2 14-8 23-17 28-11 6-21 5-27-4Z" fill={`url(#${id}-fold)`} />
      <path d="M17 23h.1M42 84h.1M85 19h.1" stroke="#DDD9ED" strokeWidth="1.9" strokeLinecap="round" />
    </IconArtwork>
  );
}
