import { Link } from '@tanstack/react-router'

export function Logo({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="KnowMood home"
      className={`inline-flex items-center gap-2 font-medium tracking-tight ${className}`}
    >
      <img
        src="/logo.svg"
        alt="KnowMood"
        className="size-8 rounded-lg bg-white"
      />
      <span>KnowMood</span>
    </Link>
  )
}
