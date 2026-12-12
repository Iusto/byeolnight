import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Supernova(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-shell`} x1="26" y1="14" x2="70" y2="86" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFDE9A" />
          <stop offset=".31" stopColor="#FB956A" />
          <stop offset=".58" stopColor="#E86E8C" />
          <stop offset="1" stopColor="#8B73C9" />
        </linearGradient>
        <radialGradient id={`${id}-ejecta`}>
          <stop stopColor="#D8F9FF" />
          <stop offset=".20" stopColor="#A4D9F9" stopOpacity=".9" />
          <stop offset=".49" stopColor="#9374B8" stopOpacity=".64" />
          <stop offset="1" stopColor="#9D5269" stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="48" cy="50" r="38" fill={`url(#${id}-ejecta)`} />
      {/* 갈라진 항성의 껍질 사이로 중심에서 뻗은 필라멘트가 드러난다. */}
      <g fill={`url(#${id}-shell)`}>
        <path d="M10 49C16 42 17 38 16 29L23 32C24 24 32 26 29 14L35 20L42 11C40 18 47 22 44 28L38 35L38 27Q32 25 29 35L25 31L26 41Q19 42 18 48Z" />
        <path d="M51 23Q62 24 68 12L68 24Q76 22 82 14L77 29L91 26C85 31 88 37 81 40L92 40Q84 49 74 48L77 43Q67 44 64 48L67 39L73 36L73 31L65 35L65 30L55 34Z" />
        <path d="M87 50C85 55 90 61 87 64L81 62L82 74L76 70C76 75 65 80 66 86L60 78L51 93Q50 83 53 75L59 67L58 76L64 69L67 72Q68 64 70 61L76 63L75 58Z" />
        <path d="M44 71Q41 78 34 82L34 74C24 78 24 68 15 72L20 65L7 63C14 58 19 58 20 53L28 49L33 54L24 58L32 58L29 64L35 63L36 70L41 66Z" />
      </g>
      <path d="M25 32Q34 36 37 42L35 41L45 50M78 30L69 38L69 42L55 51M49 55L54 64L58 66L62 74M45 55L36 61L31 61"
        stroke="#FFCCAC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 42L20 37L20 33M30 26L35 24L38 18M70 29L74 26L78 24M78 68L72 67L66 76M21 63L24 62L26 66"
        stroke="#FFDFC0" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M48 37L51 46L60 44L53 51L57 56L50 55L45 63L45 55L36 57L42 51L38 47L46 47Z"
        fill="#CAF3FF" />
      <circle className="stella-art-glow" cx="48" cy="51" r="4.4" fill="#FFF8D9" />
      <path d="M14 20l4 3M76 13l-3 5M89 72l-4-3M29 83l-2 4" stroke="#EDABAD" strokeWidth="2.1" strokeLinecap="round" />
    </IconArtwork>
  );
}
