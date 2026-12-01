interface NexoraLogoProps {
  className?: string;
}

/**
 * Unique geometric NEXORA monogram: a stylized nexus "N" formed by two
 * precision pillars connected by a luminous diagonal energy beam and orbital node.
 */
export function NexoraLogo({ className = 'h-6 w-6' }: NexoraLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nexora-beam" x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a5b4fc" />
          <stop offset="50%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {/* Left pillar */}
      <path
        d="M10 31V11C10 9.89543 10.8954 9 12 9H13.2C14.0284 9 14.7867 9.4648 15.162 10.2036L24.838 29.7964C25.2133 30.5352 25.9716 31 26.8 31H28C29.1046 31 30 30.1046 30 29V9"
        stroke="url(#nexora-beam)"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Nexus orbital accent */}
      <circle cx="30" cy="9" r="3" fill="#34d399" />
    </svg>
  );
}
