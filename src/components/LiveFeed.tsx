"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type FeedItem = { id: string; type: string; message: string; createdAt: string };

/**
 * Live activity feed. Uses Server-Sent Events from /api/activity/stream
 * (the server polls the database and pushes new rows). If SSE fails, falls back
 * to polling /api/activity every 5 seconds. Optionally refreshes the page's
 * server data when something new arrives.
 */
export function LiveFeed({
  initial,
  scope = "me",
  refreshOnNew = false,
  limit = 20,
  compact = false,
}: {
  initial: FeedItem[];
  scope?: "me" | "all";
  refreshOnNew?: boolean;
  limit?: number;
  compact?: boolean;
}) {
  const [items, setItems] = useState<FeedItem[]>(initial);
  const [live, setLive] = useState(false);
  const router = useRouter();
  const sinceRef = useRef<string>(initial[0]?.createdAt ?? new Date().toISOString());

  useEffect(() => {
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let lastRefresh = 0;

    const add = (incoming: FeedItem[]) => {
      if (!incoming.length) return;
      sinceRef.current = incoming[0].createdAt > sinceRef.current ? incoming[0].createdAt : sinceRef.current;
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const fresh = incoming.filter((i) => !seen.has(i.id));
        return [...fresh, ...prev].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, limit);
      });
      if (refreshOnNew && Date.now() - lastRefresh > 1500) {
        lastRefresh = Date.now();
        router.refresh();
      }
    };

    const startPolling = () => {
      if (poll) return;
      poll = setInterval(async () => {
        try {
          const r = await fetch(`/api/activity?scope=${scope}&since=${encodeURIComponent(sinceRef.current)}`, { cache: "no-store" });
          if (r.ok) add(((await r.json()).items as FeedItem[]) || []);
        } catch {
          /* offline - try again next tick */
        }
      }, 5000);
    };

    if (typeof EventSource !== "undefined") {
      const connect = () => {
        es = new EventSource(`/api/activity/stream?scope=${scope}&since=${encodeURIComponent(sinceRef.current)}`);
        es.onopen = () => setLive(true);
        es.addEventListener("activity", (e) => {
          try {
            add([JSON.parse((e as MessageEvent).data)]);
          } catch {
            /* ignore bad frame */
          }
        });
        es.onerror = () => {
          setLive(false);
          // The server closes the stream every ~25s on purpose; the browser reconnects.
          // If it keeps failing, fall back to polling.
          if (es && es.readyState === EventSource.CLOSED) {
            es = null;
            startPolling();
          }
        };
      };
      connect();
    } else startPolling();

    return () => {
      es?.close();
      if (poll) clearInterval(poll);
    };
  }, [scope, refreshOnNew, limit, router]);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
        <span className={`h-2 w-2 rounded-full ${live ? "animate-pulse bg-emerald-500" : "bg-slate-300"}`} />
        {live ? "Live" : "Updating"}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing yet. Activity shows up here as it happens.</p>
      ) : (
        <ul className={compact ? "space-y-2" : "space-y-3"}>
          {items.map((i) => (
            <li key={i.id} className="flex gap-3 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <div>
                <p className="text-slate-800">{i.message}</p>
                <p className="text-xs text-slate-400">{new Date(i.createdAt).toLocaleString()}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
