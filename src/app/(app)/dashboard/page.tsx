import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getFeed } from "@/lib/feed";
import { LiveFeed } from "@/components/LiveFeed";
import { Empty, PageTitle, StatusBadge } from "@/components/ui";
import { Steps } from "@/components/marketing";

export default async function DashboardPage() {
  const user = await requireUser();
  const [events, drafts, replied, won, feed] = await Promise.all([
    db.event.findMany({ where: { ownerId: user.id }, orderBy: { createdAt: "desc" }, include: { _count: { select: { matches: true } } } }),
    db.outreach.count({ where: { status: "DRAFT", match: { event: { ownerId: user.id } } } }),
    db.match.count({ where: { stage: { in: ["REPLIED", "NEGOTIATING"] }, event: { ownerId: user.id } } }),
    db.match.count({ where: { stage: "WON", event: { ownerId: user.id } } }),
    getFeed({ userId: user.id, all: false }, 15),
  ]);

  return (
    <>
      <PageTitle title={`Hi${user.name ? `, ${user.name.split(" ")[0]}` : ""}!`} intro="Here's where your sponsors stand.">
        <Link href="/dashboard/events/new" className="btn-primary">+ Add an event</Link>
      </PageTitle>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/dashboard/outreach" className="card hover:border-brand-500">
          <p className="text-sm text-slate-500">Emails waiting for you</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{drafts}</p>
        </Link>
        <Link href="/dashboard/deals" className="card hover:border-brand-500">
          <p className="text-sm text-slate-500">Brands talking to you</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{replied}</p>
        </Link>
        <Link href="/dashboard/deals" className="card hover:border-brand-500">
          <p className="text-sm text-slate-500">Sponsors won</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{won}</p>
        </Link>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Your events</h2>
          {events.length === 0 ? (
            <div className="space-y-6">
              <Empty title="Add your first event" body="It takes a few minutes. Then we start finding sponsors right away.">
                <Link href="/dashboard/events/new" className="btn-primary">Add an event</Link>
              </Empty>
              <Steps compact />
            </div>
          ) : (
            <ul className="space-y-3">
              {events.map((e) => (
                <li key={e.id}>
                  <Link href={`/dashboard/events/${e.id}`} className="card flex flex-wrap items-center justify-between gap-3 hover:border-brand-500">
                    <div>
                      <p className="font-semibold text-slate-900">{e.name}</p>
                      <p className="text-sm text-slate-500">
                        {e.type} · {e.city}
                        {e.date ? ` · ${e.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <span>{e._count.matches} matches</span>
                      <StatusBadge status={e.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card h-fit">
          <h2 className="mb-2 text-lg font-semibold text-slate-900">Live activity</h2>
          <LiveFeed initial={feed} refreshOnNew compact />
        </section>
      </div>
    </>
  );
}
