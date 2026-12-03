"use client";

import { useRef } from "react";

const STAGES = [
  ["SUGGESTED", "Suggested"],
  ["CONTACTED", "Contacted"],
  ["REPLIED", "Replied"],
  ["NEGOTIATING", "Negotiating"],
  ["WON", "Won"],
  ["LOST", "Lost"],
] as const;

export function StageSelect({ matchId, stage, action }: { matchId: string; stage: string; action: (f: FormData) => Promise<void> }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={action}>
      <input type="hidden" name="matchId" value={matchId} />
      <label className="sr-only" htmlFor={`stage-${matchId}`}>Move to</label>
      <select id={`stage-${matchId}`} name="stage" defaultValue={stage} onChange={() => ref.current?.requestSubmit()} className="input py-1 text-xs">
        {STAGES.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </form>
  );
}
