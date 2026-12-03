import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { features } from "@/lib/config";
import { isAgentRequest, publicBrand, unauthorized } from "@/lib/agent";

export const dynamic = "force-dynamic";

/**
 * GET /api/agent/pending?limit=50
 * Events that need brand research from the external agent:
 *  - "new": status RESEARCHING, or NEEDS_INFO, with no real (non-sample) matches yet,
 * The agent records that it finished an event by calling POST /api/agent/matches (with matches, or with
 * `done: true` and no matches). If nothing new happened since (no re-research, no new answers), the event
 * is left off this list, so finished-with-no-matches events don't come back forever.
 *  - "re_research": flagged for re-research (status RESEARCHING, e.g. "Search again" or answered follow-ups) and already has matches.
 * Plus brand-applicant signups waiting for review (Brand source APPLICANT, status PENDING).
 * Each event says whether it is waiting on the organizer's answers (`waitingOnAnswers`).
 */
export async function GET(req: Request) {
  if (!isAgentRequest(req)) return unauthorized();
  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));

  const events = await db.event.findMany({
    where: {
      OR: [
        { status: "RESEARCHING" },
        // NEEDS_INFO with no matches: the organizer hasn't answered yet, but the agent can still research.
        { status: { not: "DRAFT" }, matches: { none: { brand: { isSample: false } } } },
      ],
    },
    include: {
      owner: { select: { id: true, name: true, email: true, organization: true } },
      questions: { orderBy: { createdAt: "asc" } },
      matches: {
        orderBy: { score: "desc" },
        include: {
          brand: { select: { id: true, name: true, isSample: true, contactEmail: true } },
          outreach: { select: { id: true, status: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
    take: 300,
  });

  // Latest "agent finished" marker per event.
  const doneRows = await db.activityEvent.findMany({
    where: { type: "agent.done", eventId: { in: events.map((e) => e.id) } },
    orderBy: { createdAt: "desc" },
    select: { eventId: true, createdAt: true },
  });
  const agentDone = new Map<string, Date>();
  for (const r of doneRows) if (r.eventId && !agentDone.has(r.eventId)) agentDone.set(r.eventId, r.createdAt);

  const pending = [];
  for (const e of events) {
    const realMatches = e.matches.filter((m) => !m.brand.isSample);
    const openQuestions = e.questions.filter((q) => !q.answer);
    const reason = e.status === "RESEARCHING" && realMatches.length ? "re_research" : "new";
    const doneAt = agentDone.get(e.id);
    // Agent already finished and nothing changed since: skip. Any later change to the event (status set to
    // RESEARCHING by "Search again"/answers, edits) bumps updatedAt and brings it back.
    if (doneAt && e.updatedAt <= doneAt) continue;

    pending.push({
      id: e.id,
      reason,
      agentFinishedAt: doneAt?.toISOString() ?? null,
      status: e.status,
      waitingOnAnswers: openQuestions.length > 0,
      name: e.name,
      type: e.type,
      city: e.city,
      date: e.date?.toISOString().slice(0, 10) ?? null,
      audienceSize: e.audienceSize,
      demographics: e.demographics,
      description: e.description,
      needs: e.needs,
      packages: e.packages,
      budgetGoal: e.budgetGoal,
      createdAt: e.createdAt.toISOString(),
      lastResearchAt: e.lastResearchAt?.toISOString() ?? null,
      owner: e.owner,
      questions: e.questions.map((q) => ({ id: q.id, question: q.question, answer: q.answer })),
      existingMatches: e.matches.map((m) => ({
        matchId: m.id,
        brandId: m.brandId,
        brandName: m.brand.name,
        isSample: m.brand.isSample,
        brandContactEmail: m.brand.contactEmail,
        score: m.score,
        confidence: m.confidence,
        stage: m.stage,
        dismissed: m.dismissed,
        outreach: m.outreach.map((o) => ({ id: o.id, status: o.status })),
      })),
    });
    if (pending.length >= limit) break;
  }

  const applicants = await db.brand.findMany({
    where: { source: "APPLICANT", status: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: { owner: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json({
    agentMode: features.agentMode,
    events: pending,
    brandApplicants: applicants.map((b) => ({
      ...publicBrand(b),
      budgetRange: b.budgetRange,
      owner: b.owner,
      createdAt: b.createdAt.toISOString(),
    })),
  });
}
