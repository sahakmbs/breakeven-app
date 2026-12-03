import { getCurrentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { feedWhere } from "@/lib/feed";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Server-Sent Events stream for the live feed.
 * Works on Vercel serverless: the function checks the database every 2 seconds
 * for up to ~25 seconds, then closes. The browser's EventSource reconnects
 * automatically and sends Last-Event-ID, so nothing is missed or repeated.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  const url = new URL(req.url);
  const all = url.searchParams.get("scope") === "all" && user.role === "ADMIN";

  const lastId = req.headers.get("last-event-id");
  let since = new Date(lastId?.split("|")[0] || url.searchParams.get("since") || Date.now());
  if (Number.isNaN(since.getTime())) since = new Date();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (s: string) => controller.enqueue(encoder.encode(s));
      send("retry: 3000\n\n");
      const started = Date.now();
      let closed = false;
      req.signal.addEventListener("abort", () => {
        closed = true;
      });
      while (!closed && Date.now() - started < 25_000) {
        try {
          const rows = await db.activityEvent.findMany({ where: feedWhere({ userId: user.id, all }, since), orderBy: { createdAt: "asc" }, take: 50 });
          for (const r of rows) {
            const item = { id: r.id, type: r.type, message: r.message, createdAt: r.createdAt.toISOString() };
            send(`id: ${item.createdAt}|${r.id}\nevent: activity\ndata: ${JSON.stringify(item)}\n\n`);
            since = r.createdAt;
          }
          if (!rows.length) send(": keep-alive\n\n");
        } catch {
          break;
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
      try {
        controller.close();
      } catch {
        /* already closed */
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
