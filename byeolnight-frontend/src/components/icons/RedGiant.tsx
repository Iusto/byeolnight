import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function RedGiant(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={`${id}-surface`} cx=".37" cy=".34" r=".72">
          <stop stopColor="#FFD182" />
          <stop offset=".38" stopColor="#F78A49" />
          <stop offset=".72" stopColor="#DA4C40" />
          <stop offset="1" stopColor="#8A2944" />
        </radialGradient>
        <linearGradient id={`${id}-flare`} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#B64147" />
          <stop offset=".5" stopColor="#FF8248" />
          <stop offset="1" stopColor="#FFE09D" />
        </linearGradient>
      </defs>

      {/* 표면 위에서 갈라지며 길게 솟는 홍염 */}
      <path fill={`url(#${id}-flare)`}
        d="M33 34C44 27 48 24 50 17Q51 23 49 27C62 21 62 9 76 5
           C68 12 70 18 77 16Q85 14 87 8C90 21 75 27 77 33Q85 33 90 26
           C87 39 78 44 69 49L49 42Z" />
      <path d="M54 31C67 26 70 20 70 15Q68 24 64 28Q75 26 81 20C75 31 70 35 62 37Z" fill="#FFC07A" />
      <path d="M77 37Q88 35 93 28M52 20Q54 14 59 11" stroke="#FF9C6F" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="45" cy="56" r="34.5" fill={`url(#${id}-surface)`} stroke="#F28A65" strokeWidth="1.5" />
      <path d="M15 50C18 39 29 28 41 26C34 29 35 34 28 37C22 40 21 46 15 50Z" fill="#FFC37C" />
      <path d="M26 57C34 52 36 55 40 51M41 42C49 38 52 43 56 38M34 66C40 64 41 69 48 65" stroke="#FFBC75" strokeWidth="2.6" strokeLinecap="round" opacity=".84" />
      <path d="M19 71C26 76 31 73 35 77C40 82 49 83 57 79C63 77 68 77 73 69C66 85 51 91 38 88C28 86 22 79 19 71Z" fill="#9C3544" />
      <path d="M12 66Q9 63 8 59M21 78Q14 75 12 71" stroke="#FF9860" strokeWidth="2.2" strokeLinecap="round" />
    </IconArtwork>
  );
}
