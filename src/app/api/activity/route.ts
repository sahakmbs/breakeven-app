import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { getFeed } from "@/lib/feed";

export const dynamic = "force-dynamic";

/** Polling fallback for the live feed: GET /api/activity?since=ISO&scope=me|all */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const url = new URL(req.url);
  const all = url.searchParams.get("scope") === "all" && user.role === "ADMIN";
  const sinceParam = url.searchParams.get("since");
  const since = sinceParam ? new Date(sinceParam) : undefined;
  const items = await getFeed({ userId: user.id, all }, 50, since && !Number.isNaN(since.getTime()) ? since : undefined);
  return NextResponse.json({ items });
}
