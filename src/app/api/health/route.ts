import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { features } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  let database = false;
  try {
    await db.$queryRaw`SELECT 1`;
    database = true;
  } catch {
    database = false;
  }
  return NextResponse.json(
    { ok: database, database, ai: features.ai, search: features.search, email: features.email, outreachDryRun: features.outreachDryRun },
    { status: database ? 200 : 503 },
  );
}
