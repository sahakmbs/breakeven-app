export function ConfidenceBadge({ level }: { level: string }) {
  const map: Record<string, [string, string]> = {
    HIGH: ["High confidence", "bg-emerald-100 text-emerald-800"],
    MEDIUM: ["Medium confidence", "bg-amber-100 text-amber-800"],
    LOW: ["Low confidence", "bg-slate-200 text-slate-700"],
  };
  const [label, cls] = map[level] ?? map.LOW;
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    DRAFT: ["Needs your review", "bg-amber-100 text-amber-800"],
    APPROVED: ["Sending", "bg-sky-100 text-sky-800"],
    SENT: ["Sent", "bg-emerald-100 text-emerald-800"],
    FAILED: ["Failed", "bg-red-100 text-red-800"],
    REPLIED: ["Replied", "bg-violet-100 text-violet-800"],
    RESEARCHING: ["Finding sponsors...", "bg-sky-100 text-sky-800"],
    NEEDS_INFO: ["Needs your answers", "bg-amber-100 text-amber-800"],
    READY: ["Matches ready", "bg-emerald-100 text-emerald-800"],
    PENDING: ["In review", "bg-amber-100 text-amber-800"],
    ACTIVE: ["Approved", "bg-emerald-100 text-emerald-800"],
    REJECTED: ["Not approved", "bg-red-100 text-red-800"],
  };
  const [label, cls] = map[status] ?? [status.toLowerCase(), "bg-slate-100 text-slate-700"];
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function PageTitle({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {intro && <p className="mt-1 max-w-2xl text-slate-600">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="card border-dashed text-center">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{body}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
