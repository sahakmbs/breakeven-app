import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { brandInterested } from "@/app/actions";
import { ConfidenceBadge, Empty, PageTitle, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default async function BrandPortalPage({ searchParams }: { searchParams: Promise<{ applied?: string }> }) {
  const user = await requireUser("/brand");
  const sp = await searchParams;
  const brand = await db.brand.findFirst({ where: { ownerUserId: user.id } });
  if (!brand) {
    return (
      <div className="max-w-2xl">
        <PageTitle title="Brand portal" intro="Find events your customers love." />
        <Empty title="You haven't applied yet" body="Tell us about your brand. Once we approve it, matching events show up here.">
          <Link href="/brand/apply" className="btn-primary">Apply as a brand</Link>
        </Empty>
      </div>
    );
  }
  const matches =
    brand.status === "ACTIVE"
      ? await db.match.findMany({ where: { brandId: brand.id, dismissed: false }, orderBy: { score: "desc" }, include: { event: true }, take: 50 })
      : [];

  return (
    <>
      <PageTitle title={brand.name} intro="Events that match your brand.">
        <div className="flex items-center gap-2">
          <StatusBadge status={brand.status} />
          <Link href="/brand/apply" className="btn-secondary">Edit profile</Link>
        </div>
      </PageTitle>
      {sp.applied && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Thanks! We got your application.</p>}
      {brand.status === "PENDING" && (
        <Empty title="Your application is in review" body="We check every brand by hand. You'll see it here when you're approved. Matching events will then show up below." />
      )}
      {brand.status === "REJECTED" && (
        <Empty title="Not approved this time" body="Update your profile with more detail and we'll take another look." />
      )}
      {brand.status === "ACTIVE" &&
        (matches.length === 0 ? (
          <Empty title="No matching events yet" body="When an organizer adds an event that fits your brand, it shows up here." />
        ) : (
          <div className="space-y-4">
            {matches.map((m) => (
              <article key={m.id} className="card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{m.event.name}</h2>
                    <p className="text-sm text-slate-500">
                      {m.event.type} · {m.event.city}
                      {m.event.date ? ` · ${m.event.date.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })}` : ""}
                      {m.event.audienceSize ? ` · ${m.event.audienceSize.toLocaleString("en-US")} people` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-brand-700">{m.score}<span className="text-sm text-slate-400">/100</span></p>
                    <ConfidenceBadge level={m.confidence} />
                  </div>
                </div>
                {m.event.demographics && <p className="mt-3 text-sm text-slate-700"><b>Who comes:</b> {m.event.demographics}</p>}
                {m.event.packages && <p className="mt-1 text-sm text-slate-700"><b>What they offer:</b> {m.event.packages}</p>}
                <ul className="mt-3 list-disc pl-5 text-sm text-slate-600">{(m.reasons as string[]).slice(0, 3).map((r) => <li key={r}>{r}</li>)}</ul>
                <div className="mt-4">
                  {["REPLIED", "NEGOTIATING", "WON"].includes(m.stage) ? (
                    <span className="badge bg-violet-100 text-violet-800">You said you&apos;re interested. The organizer will reach out.</span>
                  ) : (
                    <form action={brandInterested}>
                      <input type="hidden" name="matchId" value={m.id} />
                      <SubmitButton pendingText="Sending...">I&apos;m interested</SubmitButton>
                    </form>
                  )}
                </div>
              </article>
            ))}
          </div>
        ))}
    </>
  );
}
