import { useId } from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export default function StellarCosmos({ className = '', size = 100 }: IconProps) {
  const id = useId();
  const starlight = `url(#${id}-starlight)`;

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" fill="none">
      <defs>
        <radialGradient id={`${id}-starlight`}>
          <stop stopColor="#FFFCDF" />
          <stop offset=".23" stopColor="#FFD8AD" />
          <stop offset=".48" stopColor="#D9ADFA" />
          <stop offset=".72" stopColor="#868CF0" stopOpacity=".74" />
          <stop offset="1" stopColor="#5149AF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-arms`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop stopColor="#7274C9" />
          <stop offset=".42" stopColor="#BFA9F2" />
          <stop offset=".63" stopColor="#F8D6BD" />
          <stop offset="1" stopColor="#A2B9FF" />
        </linearGradient>
      </defs>

      <path d="M15 21v5m-2.5-2.5h5 M88 48v4m-2-2h4 M32 82v4m-2-2h4"
        stroke="#BBC8FF" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M44 14h.1 M62 44h.1 M12 73h.1 M88 68h.1 M55 84h.1"
        stroke="#D9C7FF" strokeWidth="2.4" strokeLinecap="round" />

      {/* 중심 은하의 두 나선팔과 밝은 팽대부 */}
      <g transform="translate(39 54) rotate(-27)">
        <ellipse rx="36" ry="24" fill={starlight} />
        <path
          d="M-32 6C-33-8-18-20 2-20C17-20 27-14 26-6C24 3 9 10-1 8C11 7 20 1 20-5C20-12 9-15-3-14C-16-13-27-5-32 6Z
             M33-5C31 9 15 21-4 20C-20 19-28 12-25 5C-22-3-9-10 2-8C-9-7-19-1-19 5C-19 11-9 15 4 14C18 13 28 4 33-5Z"
          fill={`url(#${id}-arms)`}
        />
        <ellipse rx="9" ry="5.5" fill="#FFE7C7" />
        <ellipse rx="5" ry="3" fill="#FFFAE4" />
      </g>

      {/* 서로 다른 기울기와 크기로 보이는 동반 은하 */}
      <g transform="translate(77 25) rotate(-37)">
        <ellipse rx="19" ry="8" fill={starlight} />
        <path d="M-16 1Q-4-6 6-3Q14-2 17-3Q8 3-3 3Q-11 2-16 1Z" fill="#C5D3FF" />
        <ellipse rx="5" ry="2.7" fill="#FFEBCC" />
      </g>
      <g transform="translate(74 73) rotate(22)">
        <ellipse rx="15" ry="8" fill={starlight} />
        <ellipse rx="8" ry="3.6" fill="#C4BDFF" />
        <ellipse rx="3.8" ry="2.3" fill="#FFF0D8" />
      </g>
    </svg>
  );
}
