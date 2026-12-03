import Link from "next/link";
import { Logo } from "./Logo";

const nav = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-organizers", label: "Organizers" },
  { href: "/for-brands", label: "Brands" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/signin" className="btn-ghost hidden sm:inline-flex">Sign in</Link>
          <Link href="/dashboard/events/new" className="btn-primary">Get started</Link>
        </div>
      </div>
      <nav className="container-page flex gap-1 overflow-x-auto pb-2 md:hidden" aria-label="Main mobile">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="whitespace-nowrap rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-slate-600">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
