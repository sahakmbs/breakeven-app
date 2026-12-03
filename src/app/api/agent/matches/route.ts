import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { templatePitch } from "@/lib/outreach";
import {
  AgentError,
  MatchesBody,
  isAgentRequest,
  publicBrand,
  readJson,
  unauthorized,
  upsertAgentBrand,
} from "@/lib/agent";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent/matches
 * { eventId, matches: [{ brandId | brand, score, confidence?, reasons[], concerns?, pitch?: {subject, body} }], done?, note? }
 *
 * Writes matches for an event. Pitch emails are saved as DRAFT (approve-first), exactly like the app's own
 * drafts; the agent can never approve or send. Existing drafts are only updated while still DRAFT.
 * Deal stage and "not a fit" choices of the organizer are kept.
 */
export async function POST(req: Request) {
  if (!isAgentRequest(req)) return unauthorized();
  const parsed = await readJson(req, MatchesBody);
  if (!parsed.ok) return parsed.res;
  const { eventId, matches, note } = parsed.data;
  const done = parsed.data.done ?? matches.length > 0;

  const event = await db.event.findUnique({ where: { id: eventId }, include: { owner: true, questions: true } });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  type Saved = { ok: true; matchId: string; score: number; confidence: string; brand: ReturnType<typeof publicBrand>; outreach: { id: string; status: string; action: string } | null };
  type Failed = { ok: false; status: number; error: string };
  const results: (Saved | Failed)[] = [];
  let newDrafts = 0;
  for (const m of matches) {
    try {
      let brandId = m.brandId;
      if (brandId) {
        const exists = await db.brand.findUnique({ where: { id: brandId }, select: { id: true } });
        if (!exists) throw new AgentError(`Brand ${brandId} not found`, 404);
      }
      if (m.brand) {
        const up = await upsertAgentBrand(brandId ? { ...m.brand, id: brandId } : m.brand);
        brandId = up.brand.id;
      }
      if (!brandId) throw new AgentError("Each match needs brandId or an inline brand");

      const score = Math.round(m.score);
      const confidence = m.confidence ?? (score >= 70 ? "HIGH" : score >= 45 ? "MEDIUM" : "LOW");
      const match = await db.match.upsert({
        where: { eventId_brandId: { eventId, brandId } },
        create: { eventId, brandId, score, confidence, reasons: m.reasons, concerns: m.concerns ?? [], aiUsed: true },
        update: { score, confidence, reasons: m.reasons, concerns: m.concerns ?? [] , aiUsed: true },
      });

      // Draft pitch: always DRAFT (approve-first). Never auto-approve, never send.
      let outreach: { id: string; status: string; action: string } | null = null;
      const full = await db.match.findUniqueOrThrow({
        where: { id: match.id },
        include: { outreach: { orderBy: { createdAt: "asc" } }, brand: { include: { evidence: { orderBy: { date: "desc" } } } } },
      });
      const existing = full.outreach[0];
      let pitch = m.pitch ?? null;
      if (!pitch && !existing && confidence !== "LOW") {
        pitch = templatePitch({ event, brand: full.brand, match: full });
      }
      if (pitch && !existing) {
        const o = await db.outreach.create({
          data: { matchId: match.id, toEmail: full.brand.contactEmail, subject: pitch.subject, body: pitch.body, status: "DRAFT" },
        });
        newDrafts++;
        outreach = { id: o.id, status: o.status, action: "created" };
      } else if (pitch && existing && existing.status === "DRAFT") {
        const o = await db.outreach.update({
          where: { id: existing.id },
          data: { subject: pitch.subject, body: pitch.body, toEmail: existing.toEmail ?? full.brand.contactEmail },
        });
        outreach = { id: o.id, status: o.status, action: "updated" };
      } else if (existing) {
        outreach = { id: existing.id, status: existing.status, action: "kept" };
      }

      results.push({
        ok: true,
        matchId: match.id,
        score,
        confidence,
        brand: publicBrand(full.brand),
        outreach,
      });
    } catch (err) {
      const status = err instanceof AgentError ? err.status : 500;
      results.push({ ok: false, status, error: err instanceof Error ? err.message : String(err) });
    }
  }

  const saved = results.filter((r) => r.ok).length;
  const openQuestions = event.questions.filter((q) => !q.answer).length;

  const failed = results.length - saved;
  // Never mark an event finished if any match failed to save, or if the agent says done: false.
  const finish = failed === 0 && done;

  if (saved > 0 || finish) {
    const status = openQuestions > 0 ? "NEEDS_INFO" : "READY";
    // Update the event first, then record the "agent finished" marker, so pending can compare timestamps.
    await db.event.update({ where: { id: eventId }, data: { status, lastResearchAt: new Date() } });
    if (saved > 0) {
      const best = results.filter((r): r is Saved => r.ok).sort((a, b) => b.score - a.score)[0];
      await logActivity({
        userId: event.ownerId,
        eventId,
        type: "research.done",
        message:
          `Found ${saved} possible sponsor${saved === 1 ? "" : "s"} for ${event.name}. Best fit: ${best.brand.name} (${best.score}/100).` +
          (newDrafts ? ` ${newDrafts} pitch email${newDrafts === 1 ? "" : "s"} ready for your review.` : ""),
      });
    } else {
      await logActivity({
        userId: event.ownerId,
        eventId,
        type: "research.done",
        message: note || `We finished researching brands for ${event.name}. No strong matches yet; we'll keep looking.`,
      });
    }
    if (note && saved > 0) await logActivity({ userId: event.ownerId, eventId, type: "agent.note", message: note });
    if (finish) await logActivity({ userId: null, eventId, type: "agent.done", message: `Agent finished research for ${event.name}.` });
  }


  return NextResponse.json(
    { ok: failed === 0, eventId, saved, failed, newDrafts, done, results },
    { status: failed && !saved ? 400 : 200 },
  );
}
