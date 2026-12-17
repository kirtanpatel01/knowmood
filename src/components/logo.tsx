import { Link } from '@tanstack/react-router'

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="KnowMood home"
      className={`inline-flex items-center gap-2 rounded-full bg-background/80 px-2.5 py-1.5 backdrop-blur-md ring-1 ring-border/60 transition-opacity hover:opacity-90 ${className}`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className="h-6 w-6 shrink-0"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="km-logo-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="55%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
          <linearGradient id="km-logo-wave" x1="16" y1="20" x2="48" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#E0E7FF" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#km-logo-bg)" />
        <path
          d="M32 47.5C32 47.5 15 37.2 15 25.5C15 20.25 19.25 16 24.5 16C27.6 16 30.35 17.5 32 19.8C33.65 17.5 36.4 16 39.5 16C44.75 16 49 20.25 49 25.5C49 37.2 32 47.5 32 47.5Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
      </svg>
      <span className="font-heading text-sm font-semibold tracking-tight text-foreground">
        KnowMood
      </span>
    </Link>
  )
}
