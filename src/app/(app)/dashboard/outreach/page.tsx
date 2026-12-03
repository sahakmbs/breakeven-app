import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { discardOutreach, saveOutreach } from "@/app/actions";
import { ConfidenceBadge, Empty, PageTitle, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { LiveRefresh } from "@/components/LiveRefresh";

export default async function OutreachPage() {
  const user = await requireUser("/dashboard/outreach");
  const items = await db.outreach.findMany({
    where: { match: { event: { ownerId: user.id } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { match: { include: { brand: true, event: true } }, replies: { orderBy: { receivedAt: "desc" } } },
  });
  const groups: [string, typeof items][] = [
    ["Needs your review", items.filter((i) => i.status === "DRAFT" || i.status === "FAILED")],
    ["Sending", items.filter((i) => i.status === "APPROVED")],
    ["Sent and replied", items.filter((i) => i.status === "SENT" || i.status === "REPLIED")],
  ];

  return (
    <>
      <LiveRefresh />
      <PageTitle
        title="Outreach"
        intro={user.autoSend ? "Auto-send is on: confident matches are sent for you. You can still edit drafts here." : "Read each email. Change anything you like. Nothing is sent until you press Send."}
      >
        <Link href="/dashboard/settings" className="btn-secondary">Sending settings</Link>
      </PageTitle>
      {items.length === 0 ? (
        <Empty title="No emails yet" body="When we find a strong match, we write a pitch and it shows up here for your review.">
          <Link href="/dashboard" className="btn-primary">Go to my events</Link>
        </Empty>
      ) : (
        <div className="space-y-10">
          {groups.map(([title, list]) =>
            list.length ? (
              <section key={title}>
                <h2 className="mb-3 text-lg font-semibold text-slate-900">{title} ({list.length})</h2>
                <div className="space-y-4">
                  {list.map((o) => {
                    const locked = o.status === "SENT" || o.status === "REPLIED" || o.status === "APPROVED";
                    return (
                      <article key={o.id} className="card">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900">
                              {o.match.brand.name} <span className="font-normal text-slate-500">for {o.match.event.name}</span>
                            </p>
                            <div className="mt-1 flex flex-wrap gap-2">
                              <StatusBadge status={o.status} />
                              <ConfidenceBadge level={o.match.confidence} />
                              <span className="badge bg-slate-100 text-slate-700">Score {o.match.score}</span>
                              {o.match.brand.isSample && <span className="badge bg-amber-100 text-amber-800">Sample brand: never really emailed</span>}
                              {o.dryRun && o.status !== "DRAFT" && <span className="badge bg-amber-100 text-amber-800">Test send</span>}
                            </div>
                          </div>
                          {o.sentAt && <p className="text-xs text-slate-500">Sent {o.sentAt.toLocaleString()}</p>}
                        </div>
                        {o.error && <p className="mt-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{o.error}</p>}
                        {locked ? (
                          <div className="mt-4 space-y-2 text-sm">
                            <p><span className="text-slate-500">To:</span> {o.toEmail}</p>
                            <p><span className="text-slate-500">Subject:</span> {o.subject}</p>
                            <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-slate-700">{o.body}</pre>
                          </div>
                        ) : (
                          <form action={saveOutreach} className="mt-4 space-y-3">
                            <input type="hidden" name="outreachId" value={o.id} />
                            <div>
                              <label className="label" htmlFor={`to-${o.id}`}>Send to</label>
                              <input id={`to-${o.id}`} name="toEmail" type="email" defaultValue={o.toEmail ?? ""} placeholder="sponsorships@brand.com" className="input" />
                              {!o.toEmail && <p className="hint">We don&apos;t guess email addresses. Find the brand&apos;s sponsorship or partnerships contact and paste it here.</p>}
                            </div>
                            <div>
                              <label className="label" htmlFor={`subj-${o.id}`}>Subject</label>
                              <input id={`subj-${o.id}`} name="subject" defaultValue={o.subject} className="input" />
                            </div>
                            <div>
                              <label className="label" htmlFor={`body-${o.id}`}>Email</label>
                              <textarea id={`body-${o.id}`} name="body" defaultValue={o.body} rows={12} className="input font-sans" />
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <SubmitButton name="intent" value="send" pendingText="Sending...">Approve and send</SubmitButton>
                              <SubmitButton name="intent" value="save" className="btn-secondary" pendingText="Saving...">Save changes</SubmitButton>
                            </div>
                          </form>
                        )}
                        {!locked && (
                          <form action={discardOutreach} className="mt-2">
                            <input type="hidden" name="outreachId" value={o.id} />
                            <SubmitButton className="btn-ghost text-xs" pendingText="...">Discard this email</SubmitButton>
                          </form>
                        )}
                        {o.replies.length > 0 && (
                          <div className="mt-4 border-t border-slate-100 pt-3">
                            <h3 className="text-sm font-semibold text-slate-900">Replies</h3>
                            {o.replies.map((r) => (
                              <div key={r.id} className="mt-2 rounded-lg bg-violet-50 p-3 text-sm">
                                <p className="text-xs text-slate-500">From {r.fromEmail} · {r.receivedAt.toLocaleString()}</p>
                                <p className="mt-1 whitespace-pre-wrap text-slate-800">{r.text || r.subject || "(no text)"}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null,
          )}
        </div>
      )}
    </>
  );
}
