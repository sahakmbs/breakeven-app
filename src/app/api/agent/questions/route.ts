import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { logActivity } from "@/lib/activity";
import { QuestionsBody, isAgentRequest, readJson, unauthorized } from "@/lib/agent";

export const dynamic = "force-dynamic";

/**
 * POST /api/agent/questions  { eventId, questions: string[] }
 * Attach follow-up questions to an event when the info is too thin for good matching.
 * Duplicates (same text, case-insensitive) are skipped. If the event has no real matches yet,
 * it is marked NEEDS_INFO ("Needs your answers"). When the organizer answers, the app sets the
 * event back to RESEARCHING, so it shows up in GET /api/agent/pending again.
 */
export async function POST(req: Request) {
  if (!isAgentRequest(req)) return unauthorized();
  const parsed = await readJson(req, QuestionsBody);
  if (!parsed.ok) return parsed.res;
  const { eventId, questions } = parsed.data;

  const event = await db.event.findUnique({
    where: { id: eventId },
    include: { questions: true, matches: { where: { brand: { isSample: false } }, select: { id: true } } },
  });
  if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

  const asked = new Set(event.questions.map((q) => q.question.trim().toLowerCase()));
  const fresh: string[] = [];
  for (const q of questions) {
    const key = q.trim().toLowerCase();
    if (asked.has(key)) continue;
    asked.add(key);
    fresh.push(q.trim());
  }
  if (fresh.length) {
    await db.clarifyingQuestion.createMany({ data: fresh.map((question) => ({ eventId, question })) });
    if (!event.matches.length && event.status !== "NEEDS_INFO") {
      await db.event.update({ where: { id: eventId }, data: { status: "NEEDS_INFO" } });
    }
    await logActivity({
      userId: event.ownerId,
      eventId,
      type: "questions.asked",
      message: `We have ${fresh.length} quick question${fresh.length === 1 ? "" : "s"} about ${event.name} to find better sponsors.`,
    });
  }

  const all = await db.clarifyingQuestion.findMany({ where: { eventId }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({
    ok: true,
    eventId,
    added: fresh.length,
    skippedDuplicates: questions.length - fresh.length,
    questions: all.map((q) => ({ id: q.id, question: q.question, answer: q.answer })),
  });
}
