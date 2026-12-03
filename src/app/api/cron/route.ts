import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { enqueueJob, processJobs } from "@/lib/jobs";
import { isCronRequest } from "@/lib/cron";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled worker (Vercel Cron, see vercel.json). Needs CRON_SECRET.
 * 1. Re-runs research weekly for upcoming events, so matches stay fresh.
 * 2. Processes queued jobs (research, sends, retries).
 */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const stale = await db.event.findMany({
    where: {
      status: { in: ["READY", "NEEDS_INFO"] },
      OR: [{ lastResearchAt: null }, { lastResearchAt: { lt: weekAgo } }],
      AND: [{ OR: [{ date: null }, { date: { gte: new Date() } }] }],
    },
    take: 5,
    select: { id: true },
  });
  for (const e of stale) await enqueueJob("RESEARCH", { eventId: e.id });

  const result = await processJobs({ limit: 10, timeBudgetMs: 50_000 });
  return NextResponse.json({ ok: true, refreshed: stale.length, ...result });
}
