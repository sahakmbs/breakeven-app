import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { requireUser } from "@/lib/session";
import { signOutAction } from "@/app/actions";
import { features } from "@/lib/config";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const organizer = [
    { href: "/dashboard", label: "Overview" },
    { href: "/dashboard/events/new", label: "Add event" },
    { href: "/dashboard/outreach", label: "Outreach" },
    { href: "/dashboard/deals", label: "Deals board" },
    { href: "/activity", label: "Live activity" },
    { href: "/dashboard/settings", label: "Settings" },
  ];
  const brand = [
    { href: "/brand", label: "Brand portal" },
    { href: "/brand/apply", label: "Brand profile" },
  ];
  const admin = [
    { href: "/admin", label: "Admin" },
    { href: "/admin/brands", label: "Approve brands" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/activity", label: "All activity" },
    { href: "/admin/settings", label: "Admin settings" },
  ];
  const sections: [string, typeof organizer][] = [["Organizer", organizer]];
  if (user.role === "BRAND" || user.role === "ADMIN") sections.push(["Brand", brand]);
  else sections.push(["Are you a brand?", [{ href: "/brand/apply", label: "Apply as a brand" }]]);
  if (user.role === "ADMIN") sections.push(["Admin", admin]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="flex h-14 items-center justify-between gap-4 px-4">
          <Logo href="/dashboard" />
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-500 sm:inline">{user.email}</span>
            <form action={signOutAction}>
              <button className="btn-ghost py-1.5">Sign out</button>
            </form>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-slate-100 px-2 py-2 lg:hidden" aria-label="App mobile">
          {sections.flatMap(([, links]) => links).map((l) => (
            <Link key={l.href + l.label} href={l.href} className="whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
              {l.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="flex">
        <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white lg:block">
          <nav className="sticky top-14 space-y-6 p-4" aria-label="App">
            {sections.map(([title, links]) => (
              <div key={title}>
                <p className="px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</p>
                <ul className="mt-2 space-y-0.5">
                  {links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link href={l.href} className="block rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-8">
          {features.outreachDryRun && (
            <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
              Test mode: emails to brands are not really sent{features.email ? " (OUTREACH_DRY_RUN is on)" : " until email is set up (AUTH_RESEND_KEY)"}.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
