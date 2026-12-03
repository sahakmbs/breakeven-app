import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { features } from "@/lib/config";
import { runJobsNow } from "@/app/actions";
import { PageTitle } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default async function AdminPage() {
  await requireAdmin();
  const [users, events, pending, brands, sent, queued, failed, recentJobs] = await Promise.all([
    db.user.count(),
    db.event.count(),
    db.brand.count({ where: { status: "PENDING" } }),
    db.brand.count({ where: { status: "ACTIVE" } }),
    db.outreach.count({ where: { status: { in: ["SENT", "REPLIED"] } } }),
    db.job.count({ where: { status: "QUEUED" } }),
    db.job.count({ where: { status: "FAILED" } }),
    db.job.findMany({ orderBy: { updatedAt: "desc" }, take: 10 }),
  ]);
  const stats = [
    ["Users", users, "/admin/users"],
    ["Events", events, "/admin/activity"],
    ["Brands waiting for review", pending, "/admin/brands"],
    ["Active brands", brands, "/admin/brands"],
    ["Emails sent", sent, "/admin/activity"],
    ["Jobs queued / failed", `${queued} / ${failed}`, "/admin"],
  ] as const;
  const integrations = [
    ["AI (OpenAI-compatible)", features.ai, "AI_API_KEY"],
    ["Web search (Tavily or Brave)", features.search, "TAVILY_API_KEY or BRAVE_SEARCH_API_KEY"],
    ["Email (Resend)", features.email, "AUTH_RESEND_KEY"],
    ["Reply tracking (Resend inbound)", features.inbound, "INBOUND_REPLY_ADDRESS"],
  ] as const;

  return (
    <>
      <PageTitle title="Admin" intro="The whole platform at a glance." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(([label, value, href]) => (
          <Link key={label} href={href} className="card hover:border-brand-500">
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
          </Link>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-lg font-semibold text-slate-900">Integrations</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {integrations.map(([label, on, env]) => (
              <li key={label} className="flex items-center justify-between gap-3">
                <span>{label}</span>
                <span className={`badge ${on ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{on ? "On" : `Off (set ${env})`}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Background jobs</h2>
            <form action={runJobsNow}>
              <SubmitButton className="btn-secondary py-1.5" pendingText="Running...">Run queued jobs now</SubmitButton>
            </form>
          </div>
          <ul className="mt-3 space-y-1 text-sm">
            {recentJobs.length === 0 && <li className="text-slate-500">No jobs yet.</li>}
            {recentJobs.map((j) => (
              <li key={j.id} className="flex justify-between gap-2">
                <span className="text-slate-700">{j.type.toLowerCase()} · {j.status.toLowerCase()}{j.error ? ` · ${j.error.slice(0, 60)}` : ""}</span>
                <span className="text-xs text-slate-400">{j.updatedAt.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
