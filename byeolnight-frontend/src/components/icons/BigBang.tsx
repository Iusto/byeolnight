import { useId } from 'react';
import './BigBang.css';

interface IconProps {
  className?: string;
  size?: number;
}

export default function BigBang({ className = '', size = 100 }: IconProps) {
  const id = useId();

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" fill="none">
      <defs>
        <radialGradient id={`${id}-space`} cx=".49" cy=".48" r=".53">
          <stop stopColor="#37315A" />
          <stop offset=".67" stopColor="#17233D" />
          <stop offset="1" stopColor="#121A32" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-front`} x1="22" y1="19" x2="85" y2="74" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E99E86" />
          <stop offset=".26" stopColor="#FFE6B6" />
          <stop offset=".46" stopColor="#D39CDD" />
          <stop offset=".67" stopColor="#9277C9" />
          <stop offset=".85" stopColor="#79E6DE" />
          <stop offset="1" stopColor="#3D869E" />
        </linearGradient>
        <radialGradient id={`${id}-light`}>
          <stop stopColor="#FFF7CA" />
          <stop offset=".17" stopColor="#FFE7A3" />
          <stop offset=".39" stopColor="#F68C63" stopOpacity=".92" />
          <stop offset=".68" stopColor="#D3587C" stopOpacity=".39" />
          <stop offset="1" stopColor="#834892" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="50" cy="50" rx="52" ry="50" fill={`url(#${id}-space)`} />
      <path
        d="M8 46C13 27 24 15 38 13C30 17 29 22 25 26
           C33 19 42 15 54 17C65 19 67 26 77 28C88 33 93 44 92 55
           C90 48 87 43 84 42C91 58 86 73 74 81
           C81 69 79 65 82 57C85 48 79 45 75 38
           C71 32 62 35 57 28C51 21 43 24 37 23C26 22 15 33 8 46Z"
        fill={`url(#${id}-front)`}
      />
      <path
        d="M11 40C22 17 38 9 53 12C43 12 38 17 34 20
           C29 19 20 27 11 40ZM59 17C70 18 69 25 79 27
           C87 29 95 39 95 49C91 36 85 33 77 32C70 30 68 21 59 17Z"
        fill={`url(#${id}-front)`} opacity=".65"
      />
      <path d="M86 57C88 65 81 80 67 85C78 83 89 75 91 61Z" fill="#8DE3DB" opacity=".7" />
      <path d="M16 38C23 28 29 22 35 22M46 19C58 18 61 26 68 29M85 44C88 50 87 56 85 61" stroke="#FFF0D1" strokeWidth="1.4" strokeLinecap="round" opacity=".85" />

      <path className="big-bang-wave" d="M17 52C25 38 36 29 47 32C55 35 58 32 65 39C73 47 74 56 70 63C72 51 66 45 60 42C52 38 48 42 43 39C34 34 24 44 17 52Z" fill={`url(#${id}-front)`} />

      <ellipse cx="35" cy="63" rx="27" ry="22" transform="rotate(-24 35 63)" fill={`url(#${id}-light)`} />
      <path d="M12 73Q28 65 30 63Q31 60 32 52Q33 59 36 60Q42 60 54 55Q41 63 36 65Q34 68 33 75Q32 68 30 67Q23 68 12 73Z" fill="#FFF4C5" />
      <circle cx="33" cy="63" r="3.4" fill="#FFFDF0" />
      <path d="M13 54h.2m9-6h.3m28-18h.3m7 17h.5m7-9h.3m-13 28h.4m13 6h.3m-22 7h.3m33-62h.3" stroke="#E7E7F3" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
