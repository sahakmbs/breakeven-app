import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { moveDeal } from "@/app/actions";
import { StageSelect } from "@/components/StageSelect";
import { ConfidenceBadge, PageTitle } from "@/components/ui";
import { LiveRefresh } from "@/components/LiveRefresh";

const COLUMNS = [
  ["SUGGESTED", "Suggested", "Brands we think fit."],
  ["CONTACTED", "Contacted", "Pitch sent."],
  ["REPLIED", "Replied", "They wrote back."],
  ["NEGOTIATING", "Negotiating", "Working out the deal."],
  ["WON", "Won", "They're sponsoring!"],
  ["LOST", "Lost", "Not this time."],
] as const;

export default async function DealsPage() {
  const user = await requireUser("/dashboard/deals");
  const matches = await db.match.findMany({
    where: { event: { ownerId: user.id }, dismissed: false },
    orderBy: [{ score: "desc" }],
    include: { brand: true, event: true },
  });

  return (
    <>
      <LiveRefresh />
      <PageTitle title="Deals board" intro="Every sponsor, from first idea to signed deal. Change a card's stage with its menu. Replies move cards for you." />
      {matches.length === 0 ? (
        <p className="text-slate-600">No deals yet. <Link href="/dashboard/events/new" className="text-brand-700 underline">Add an event</Link> to get matches.</p>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4">
          <div className="grid min-w-[1100px] grid-cols-6 gap-3">
            {COLUMNS.map(([stage, title, hint]) => {
              const cards = matches.filter((m) => m.stage === stage);
              return (
                <section key={stage} className="rounded-xl bg-slate-100 p-3">
                  <h2 className="text-sm font-semibold text-slate-900">{title} <span className="text-slate-400">({cards.length})</span></h2>
                  <p className="mb-3 text-xs text-slate-500">{hint}</p>
                  <ul className="space-y-2">
                    {cards.map((m) => (
                      <li key={m.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                        <p className="text-sm font-semibold text-slate-900">{m.brand.name}</p>
                        <Link href={`/dashboard/events/${m.eventId}`} className="text-xs text-slate-500 hover:underline">{m.event.name}</Link>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-brand-700">{m.score}/100</span>
                          <ConfidenceBadge level={m.confidence} />
                        </div>
                        <div className="mt-2">
                          <StageSelect matchId={m.id} stage={m.stage} action={moveDeal} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
