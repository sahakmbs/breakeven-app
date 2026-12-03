import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-bold text-slate-900" aria-label="Breakeven Events home">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#0f766e" />
        <path d="M7 20h18" stroke="#99f6e4" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M9 17l5-6 4 4 5-6" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>
        Breakeven<span className="font-medium text-brand-700"> Events</span>
      </span>
    </Link>
  );
}
