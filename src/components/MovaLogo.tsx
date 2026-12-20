export function MovaLogo({ size = 44, glow = true }: { size?: number; glow?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="MOVA Logo"
      className={`shrink-0 ${glow ? 'drop-shadow-[0_0_16px_rgba(139,92,246,0.55)]' : ''}`}
    >
      <defs>
        <linearGradient id="movaNeonStroke" x1="16" y1="14" x2="112" y2="114" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E879F9" />
          <stop offset="48%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id="movaNeonFill" x1="26" y1="22" x2="104" y2="106" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9333EA" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      <rect
        x="6"
        y="6"
        width="116"
        height="116"
        rx="28"
        fill="#0A0C1E"
        stroke="url(#movaNeonStroke)"
        strokeWidth="3"
        strokeOpacity="0.65"
      />
      <path
        d="M41 33.5C41 28.1 46.9 24.8 51.5 27.6L96.5 55.1C100.9 57.8 100.9 64.2 96.5 66.9L51.5 94.4C46.9 97.2 41 93.9 41 88.5V33.5Z"
        fill="url(#movaNeonFill)"
        stroke="url(#movaNeonStroke)"
        strokeWidth="8.5"
        strokeLinejoin="round"
      />
      <path
        d="M52 46.5L78.5 61L52 75.5V46.5Z"
        stroke="#E0F2FE"
        strokeOpacity="0.7"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
