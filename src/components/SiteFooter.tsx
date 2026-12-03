import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-slate-200 bg-slate-50">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-slate-600">Sponsors for your event, so it pays for itself.</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Product</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link href="/how-it-works">How it works</Link></li>
            <li><Link href="/pricing">Pricing</Link></li>
            <li><Link href="/faq">FAQ</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">For you</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link href="/for-organizers">Event organizers</Link></li>
            <li><Link href="/for-brands">Brands and sponsors</Link></li>
            <li><Link href="/brand/apply">Apply as a brand</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Account</h3>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li><Link href="/signin">Sign in</Link></li>
            <li><Link href="/dashboard">Dashboard</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} Breakeven Events. You approve every email before it&apos;s sent.
      </div>
    </footer>
  );
}
