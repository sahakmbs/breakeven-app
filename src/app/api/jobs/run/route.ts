import { NextResponse } from "next/server";
import { processJobs } from "@/lib/jobs";
import { isCronRequest } from "@/lib/cron";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Process queued jobs now. Allowed for admins, or with the CRON_SECRET (e.g. an external cron service). */
export async function POST(req: Request) {
  if (!isCronRequest(req)) {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await processJobs({ limit: 10 });
  return NextResponse.json({ ok: true, ...result });
}
export const GET = POST;
