import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Mercury(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <radialGradient id={id} cx="28%" cy="27%" r="79%">
          <stop stopColor="#F1E2C7" />
          <stop offset=".4" stopColor="#BAAD9F" />
          <stop offset=".72" stopColor="#807A7E" />
          <stop offset="1" stopColor="#403F52" />
        </radialGradient>
      </defs>

      <circle cx="50" cy="50" r="36" fill={`url(#${id})`} />
      <path d="M18 38A36 36 0 0 1 48 14C34 18 24 27 18 38Z" fill="#F5DDB8" />
      <path d="M61 16A36 36 0 0 1 58 85C73 72 78 46 61 16Z" fill="#423F51" opacity=".56" />
      <path d="M23 40C24 32 33 27 40 28C47 28 50 33 48 39C45 46 34 50 27 47C24 46 22 44 23 40Z"
        fill="#817876" />
      <path d="M24 41C26 49 42 46 48 36C48 43 38 51 29 49C25 48 23 45 24 41Z" fill="#E2CFB3" />
      <path d="M49 59C50 53 58 50 63 52C68 54 67 60 63 64C58 69 49 67 49 59Z" fill="#625E68" />
      <path d="M50 62C54 67 63 62 66 57C66 64 59 69 53 67Z" fill="#AE9D91" />
      <ellipse cx="36" cy="62" rx="4.7" ry="3.7" transform="rotate(-19 36 62)" fill="#8A7F7E" />
      <ellipse cx="57" cy="30" rx="3" ry="2.5" fill="#908283" />
      <path d="M18 48l4 4 5 1m33-10 5-4 3-1" stroke="#DDD0BB" strokeWidth="1.4" strokeLinecap="round" opacity=".62" />
    </IconArtwork>
  );
}
