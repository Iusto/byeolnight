import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function StellarLightYear(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-trail`} x1="14" y1="72" x2="83" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6685D3" />
          <stop offset=".35" stopColor="#83CEF6" />
          <stop offset=".72" stopColor="#D9F4F2" />
          <stop offset="1" stopColor="#FFDEA1" />
        </linearGradient>
        <radialGradient id={`${id}-arrival`}>
          <stop stopColor="#FFE6A5" stopOpacity=".86" />
          <stop offset=".4" stopColor="#EFAE69" stopOpacity=".44" />
          <stop offset="1" stopColor="#D8878D" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path d="M15 73L72 29L82 25L78 31L20 76Z" fill={`url(#${id}-trail)`} />
      <path d="M22 79L46 61M46 47L67 32" stroke="#70B7E3" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M26 66L69 34" stroke="#C6EAFF" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M17 62L20 69L27 71L20 75L18 82L14 75L8 73L14 69Z" fill="#A7E3FE" />
      <circle cx="78" cy="29" r="20" fill={`url(#${id}-arrival)`} />
      <path className="stella-art-glow" d="M78 13L81 24L92 28L82 32L79 44L75 34L64 30L74 25Z" fill="#FFE3A9" />
      <path d="M78 21L80 27L85 29L80 31L78 37L76 31L71 29L76 27Z" fill="#FFFAE5" />
      <path d="M28 35h.1M56 74h.1M89 55h.1M11 53h.1" stroke="#ABC6E4" strokeWidth="2" strokeLinecap="round" />
    </IconArtwork>
  );
}
