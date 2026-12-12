import type { ReactNode } from 'react';
import './icon-artwork.css';

export interface ArtworkProps {
  className?: string;
  size?: number;
}

export default function IconArtwork({
  className,
  size = 100,
  children,
}: ArtworkProps & { children: ReactNode }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" fill="none">
      {children}
    </svg>
  );
}
