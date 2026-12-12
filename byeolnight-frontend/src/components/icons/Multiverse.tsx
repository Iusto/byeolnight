import { useId } from 'react';
import IconArtwork, { type ArtworkProps } from './IconArtwork';

export default function Multiverse(props: ArtworkProps) {
  const id = useId();

  return (
    <IconArtwork {...props}>
      <defs>
        <linearGradient id={`${id}-dusk`} x2=".25" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#3E3368" />
          <stop offset=".46" stopColor="#A35C86" />
          <stop offset=".78" stopColor="#FDB287" />
          <stop offset="1" stopColor="#573D71" />
        </linearGradient>
        <radialGradient id={`${id}-mist`} cx="35%" cy="29%" r="74%">
          <stop stopColor="#BAEDDF" />
          <stop offset=".42" stopColor="#58B8B0" />
          <stop offset="1" stopColor="#264D69" />
        </radialGradient>
        <radialGradient id={`${id}-night`} cx="37%" cy="28%" r="78%">
          <stop stopColor="#ACA9F1" />
          <stop offset=".54" stopColor="#6A58A8" />
          <stop offset="1" stopColor="#323550" />
        </radialGradient>
        <clipPath id={`${id}-horizon`}>
          <circle cx="36" cy="55" r="28.5" />
        </clipPath>
      </defs>

      <circle cx="71" cy="27" r="19" fill={`url(#${id}-mist)`} stroke="#86DCCE" strokeWidth="2.2" />
      <path d="M55 31C63 33 70 24 76 23C81 22 85 22 89 25C87 23 84 29 77 29C69 29 63 37 55 33Z"
        fill="#D9FFF0" opacity=".88" />
      <circle cx="76" cy="73" r="13.5" fill={`url(#${id}-night)`} stroke="#B8A3E5" strokeWidth="1.8" />
      <path d="M73 67C70 72 73 77 78 78C72 80 67 76 67 72C67 69 70 67 73 67Z" fill="#F5DECB" />
      <circle cx="36" cy="55" r="29.5" fill={`url(#${id}-dusk)`} stroke="#FFD8B0" strokeWidth="2.4" />
      <g clipPath={`url(#${id}-horizon)`}>
        <circle cx="44" cy="53" r="7.4" fill="#FFE5AA" />
        <path d="M4 67 19 58 26 62 41 54 57 64 68 59V88H4Z" fill="#725279" />
        <path d="M1 68 19 67 31 56 41 64 50 62 68 71V88H1Z" fill="#393856" />
        <path d="M2 75Q21 71 31 67T54 67Q42 67 32 72T5 80Z" fill="#E39A90" />
      </g>
      <path d="M12 42Q17 30 29 28M59 18Q62 13 68 12" stroke="#FFEDDA" strokeWidth="2" strokeLinecap="round" />
      <path className="stella-art-glow" d="m43 11 1.2 3.2 3.3 1.2-3.3 1.2L43 20l-1.2-3.4-3.2-1.2 3.2-1.2Z"
        fill="#DBD6EB" />
    </IconArtwork>
  );
}
