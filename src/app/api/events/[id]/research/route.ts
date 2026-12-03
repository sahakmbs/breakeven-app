import { after, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { enqueueJob, processJobs } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Start (or restart) sponsor research for an event. Returns right away; the job runs in the background. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const { id } = await params;
  const event = await db.event.findUnique({ where: { id } });
  if (!event || (event.ownerId !== user.id && user.role !== "ADMIN")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await db.event.update({ where: { id }, data: { status: "RESEARCHING" } });
  const job = await enqueueJob("RESEARCH", { eventId: id });
  after(() => processJobs({ limit: 5 }).catch((e) => console.error(e)));
  return NextResponse.json({ ok: true, jobId: job.id }, { status: 202 });
}
