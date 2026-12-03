import type { JobType, Prisma } from "@prisma/client";
import { db } from "./db";
import { runResearch } from "./research";
import { sendOutreach } from "./outreach";

/**
 * Tiny database-backed job queue that works on serverless.
 * - Jobs are rows in the Job table.
 * - They run right after the request that created them (via next/server `after`),
 *   and the cron route (/api/cron) picks up anything left over or retried.
 */
export async function enqueueJob(type: JobType, payload: Prisma.InputJsonValue, runAfter = new Date()) {
  return db.job.create({ data: { type, payload, runAfter } });
}

const MAX_ATTEMPTS = 3;

export async function processJobs({ limit = 5, timeBudgetMs = 50_000 } = {}): Promise<{ processed: number; failed: number }> {
  const started = Date.now();
  let processed = 0;
  let failed = 0;

  // Un-stick jobs that were "RUNNING" for over 10 minutes (e.g. a function timed out).
  await db.job.updateMany({
    where: { status: "RUNNING", updatedAt: { lt: new Date(Date.now() - 10 * 60_000) } },
    data: { status: "QUEUED" },
  });

  while (processed + failed < limit && Date.now() - started < timeBudgetMs) {
    const next = await db.job.findFirst({
      where: { status: "QUEUED", runAfter: { lte: new Date() } },
      orderBy: { createdAt: "asc" },
    });
    if (!next) break;
    // Claim it (only one worker wins).
    const claimed = await db.job.updateMany({
      where: { id: next.id, status: "QUEUED" },
      data: { status: "RUNNING", attempts: { increment: 1 } },
    });
    if (!claimed.count) continue;

    try {
      const payload = next.payload as Record<string, string>;
      if (next.type === "RESEARCH") await runResearch(payload.eventId);
      else if (next.type === "SEND_OUTREACH") await sendOutreach(payload.outreachId);
      await db.job.update({ where: { id: next.id }, data: { status: "DONE", error: null } });
      processed++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const retry = next.attempts + 1 < MAX_ATTEMPTS || msg === "RETRY_LATER";
      const delay = msg === "RETRY_LATER" ? 6 * 3600_000 : 5 * 60_000 * (next.attempts + 1);
      await db.job.update({
        where: { id: next.id },
        data: retry
          ? { status: "QUEUED", error: msg, runAfter: new Date(Date.now() + delay), ...(msg === "RETRY_LATER" ? { attempts: { decrement: 1 } } : {}) }
          : { status: "FAILED", error: msg },
      });
      if (next.type === "RESEARCH" && !retry) {
        const eventId = (next.payload as Record<string, string>).eventId;
        await db.event.update({ where: { id: eventId }, data: { status: "READY" } }).catch(() => {});
      }
      failed++;
      console.error("[jobs] failed", next.type, msg);
    }
  }
  return { processed, failed };
}
