import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getFeed } from "@/lib/feed";
import { answerQuestions, deleteEvent, dismissMatch, draftForMatch, rerunResearch } from "@/app/actions";
import { ConfidenceBadge, Empty, PageTitle, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { LiveFeed } from "@/components/LiveFeed";
import { features } from "@/lib/config";
import type { Check } from "@/lib/scoring";

export default async function EventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; dismissed?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/dashboard/events/${id}`);
  const event = await db.event.findUnique({
    where: { id },
    include: {
      questions: { orderBy: { createdAt: "asc" } },
      matches: {
        orderBy: { score: "desc" },
        include: { brand: { include: { evidence: { orderBy: { date: "desc" }, take: 3 } } }, outreach: { select: { id: true, status: true } } },
      },
    },
  });
  if (!event || (event.ownerId !== user.id && user.role !== "ADMIN")) notFound();
  const showDismissed = sp.dismissed === "1";
  // No sample data in production: hide matches to sample brands when the agent does the research.
  const matches = event.matches.filter((m) => (showDismissed || !m.dismissed) && !(features.agentMode && m.brand.isSample));
  const open = event.questions.filter((q) => !q.answer);
  const feed = await getFeed({ userId: event.ownerId, all: false }, 8);
  const lowShare = matches.length ? matches.filter((m) => m.confidence === "LOW").length / matches.length : 1;

  return (
    <>
      <PageTitle title={event.name} intro={`${event.type} · ${event.city}${event.date ? ` · ${event.date.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })}` : ""}${event.audienceSize ? ` · ${event.audienceSize.toLocaleString("en-US")} people` : ""}`}>
        <div className="flex items-center gap-2">
          <StatusBadge status={event.status} />
          <form action={rerunResearch}>
            <input type="hidden" name="eventId" value={event.id} />
            <SubmitButton className="btn-secondary" pendingText="Starting...">Search again</SubmitButton>
          </form>
        </div>
      </PageTitle>

      {sp.new && event.status === "RESEARCHING" && (
        <p className="mb-6 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          {features.agentMode
            ? "Got it! We're researching brands for your event. This page updates by itself, usually within a few hours."
            : "Got it! We're looking for sponsors now. This page updates by itself. It usually takes under a minute."}
        </p>
      )}

      {open.length > 0 && (
        <section className="card mb-6 border-amber-200 bg-amber-50/50">
          <h2 className="text-lg font-semibold text-slate-900">A few quick questions</h2>
          <p className="mt-1 text-sm text-slate-600">
            We&apos;re not sure enough yet. Your answers help us find better sponsors. Answer what you can, and we&apos;ll search again.
          </p>
          <form action={answerQuestions} className="mt-4 space-y-4">
            <input type="hidden" name="eventId" value={event.id} />
            {open.map((q) => (
              <div key={q.id}>
                <label className="label" htmlFor={`q_${q.id}`}>{q.question}</label>
                <textarea id={`q_${q.id}`} name={`q_${q.id}`} rows={2} className="input" />
              </div>
            ))}
            <SubmitButton pendingText="Saving...">Save answers and search again</SubmitButton>
          </form>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="space-y-4 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">Possible sponsors ({matches.length})</h2>
            <Link href={`?dismissed=${showDismissed ? "0" : "1"}`} className="text-sm text-brand-700 underline">{showDismissed ? "Hide dismissed" : "Show dismissed"}</Link>
          </div>
          {matches.length > 0 && lowShare > 0.5 && (
            <p className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
              <b>Heads up:</b> most matches have low confidence. That usually means your event is unusual or some details are missing. Answer the questions above to improve them.
            </p>
          )}
          {!features.search && !features.agentMode && (
            <p className="text-xs text-slate-500">Live web research is off, so matches come from brands already in our database. Add a search key to turn it on.</p>
          )}
          {matches.length === 0 ? (
            features.agentMode ? (
              <Empty
                title="Researching brands… (usually within a few hours)"
                body="We're looking for real brands that fit your event. Matches and draft pitch emails show up here by themselves. Nothing is sent without your approval."
              />
            ) : (
              <Empty
                title={event.status === "RESEARCHING" ? "Looking for sponsors..." : "No matches yet"}
                body={event.status === "RESEARCHING" ? "Hang tight. Results show up here automatically." : "Answer the questions above, or add more details, then search again."}
              />
            )
          ) : (
            matches.map((m) => {
              const reasons = (m.reasons as string[]) || [];
              const concerns = (m.concerns as string[]) || [];
              const checks = (m.checks as Check[] | null) || [];
              const outreach = m.outreach[0];
              return (
                <article key={m.id} className={`card ${m.dismissed ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">{m.brand.name}</h3>
                        {m.brand.isSample && <span className="badge bg-amber-100 text-amber-800">Sample data</span>}
                        {m.brand.source === "APPLICANT" && <span className="badge bg-violet-100 text-violet-800">Signed up</span>}
                        {m.brand.source === "RESEARCH" && <span className="badge bg-sky-100 text-sky-800">Found by research</span>}
                      </div>
                      <p className="text-sm text-slate-500">{[m.brand.industry, m.brand.website].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-bold text-brand-700">{m.score}<span className="text-sm text-slate-400">/100</span></p>
                      <ConfidenceBadge level={m.confidence} />
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">Why it fits</h4>
                      {reasons.length ? (
                        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                      ) : (
                        <p className="mt-1 text-sm text-slate-500">No strong reasons yet.</p>
                      )}
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">Not sure about</h4>
                      {concerns.length ? (
                        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-600">{concerns.map((r) => <li key={r}>{r}</li>)}</ul>
                      ) : (
                        <p className="mt-1 text-sm text-slate-500">Nothing major.</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-4">
                    <h4 className="text-sm font-semibold text-slate-900">Proof of recent activity</h4>
                    {m.brand.evidence.length ? (
                      <ul className="mt-1 space-y-1 text-sm">
                        {m.brand.evidence.map((e) => (
                          <li key={e.id} className="text-slate-700">
                            <a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-700 underline">{e.title}</a>
                            <span className="text-slate-400"> · {e.kind}{e.date ? ` · ${e.date.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}` : ""}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-sm text-slate-500">No proof found yet.</p>
                    )}
                  </div>
                  {checks.length > 0 && (
                    <details className="mt-4 text-sm">
                      <summary className="cursor-pointer font-medium text-slate-700">How we scored this</summary>
                      <table className="mt-2 w-full text-left">
                        <tbody>
                          {checks.map((c) => (
                            <tr key={c.label} className="border-t border-slate-100">
                              <td className="py-1.5 pr-3 font-medium text-slate-800">{c.label}</td>
                              <td className="py-1.5 pr-3 tabular-nums text-slate-600">{c.points}/{c.max}</td>
                              <td className="py-1.5 text-slate-600">{c.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-2 text-xs text-slate-500">{m.aiUsed ? "Final score blends these checks with an AI review." : "Score is the sum of these checks."}</p>
                    </details>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    {outreach ? (
                      <Link href="/dashboard/outreach" className="btn-secondary">View email ({outreach.status.toLowerCase()})</Link>
                    ) : (
                      <form action={draftForMatch}>
                        <input type="hidden" name="matchId" value={m.id} />
                        <SubmitButton pendingText="Writing...">Write pitch email</SubmitButton>
                      </form>
                    )}
                    <form action={dismissMatch}>
                      <input type="hidden" name="matchId" value={m.id} />
                      <SubmitButton className="btn-ghost" pendingText="...">{m.dismissed ? "Restore" : "Not a fit"}</SubmitButton>
                    </form>
                  </div>
                </article>
              );
            })
          )}
        </section>
        <aside className="space-y-6">
          <section className="card">
            <h2 className="mb-2 text-lg font-semibold text-slate-900">Live activity</h2>
            <LiveFeed initial={feed} refreshOnNew compact limit={8} />
          </section>
          <section className="card text-sm">
            <h2 className="text-lg font-semibold text-slate-900">Event details</h2>
            <dl className="mt-3 space-y-2">
              {[
                ["Who comes", event.demographics],
                ["About", event.description],
                ["Needs", event.needs],
                ["Offers sponsors", event.packages],
                ["Break-even goal", event.budgetGoal ? `$${event.budgetGoal.toLocaleString("en-US")}` : null],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="font-medium text-slate-700">{k}</dt>
                  <dd className="text-slate-600">{v || "Not added"}</dd>
                </div>
              ))}
            </dl>
            {event.questions.some((q) => q.answer) && (
              <div className="mt-4">
                <p className="font-medium text-slate-700">Your answers</p>
                <ul className="mt-1 space-y-1 text-slate-600">
                  {event.questions.filter((q) => q.answer).map((q) => <li key={q.id}><span className="text-slate-400">{q.question}</span> {q.answer}</li>)}
                </ul>
              </div>
            )}
            <form action={deleteEvent} className="mt-6">
              <input type="hidden" name="eventId" value={event.id} />
              <SubmitButton className="btn-danger" pendingText="Deleting...">Delete event</SubmitButton>
            </form>
          </section>
        </aside>
      </div>
    </>
  );
}
