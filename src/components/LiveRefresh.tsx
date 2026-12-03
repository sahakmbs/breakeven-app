"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-fetches the page's server data when new activity arrives (SSE, with polling fallback). */
export function LiveRefresh({ scope = "me" }: { scope?: "me" | "all" }) {
  const router = useRouter();
  useEffect(() => {
    let since = new Date().toISOString();
    let last = 0;
    let poll: ReturnType<typeof setInterval> | null = null;
    const bump = (at?: string) => {
      if (at && at > since) since = at;
      if (Date.now() - last > 1500) {
        last = Date.now();
        router.refresh();
      }
    };
    let es: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      es = new EventSource(`/api/activity/stream?scope=${scope}&since=${encodeURIComponent(since)}`);
      es.addEventListener("activity", (e) => {
        try {
          bump(JSON.parse((e as MessageEvent).data).createdAt);
        } catch {
          bump();
        }
      });
      es.onerror = () => {
        if (es?.readyState === EventSource.CLOSED && !poll) poll = setInterval(() => router.refresh(), 10000);
      };
    } else poll = setInterval(() => router.refresh(), 10000);
    return () => {
      es?.close();
      if (poll) clearInterval(poll);
    };
  }, [router, scope]);
  return null;
}
