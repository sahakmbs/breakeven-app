import Link from "next/link";

export const STEPS = [
  {
    title: "Tell us about your event",
    body: "What it is, where, when, and who's coming. It takes a few minutes.",
  },
  {
    title: "See brands that fit, and why",
    body: "We find brands that sponsor events like yours. Each one gets a score, plain reasons, and proof with links.",
  },
  {
    title: "Approve the emails. We send them.",
    body: "We write a short, personal pitch to each brand. You read it, edit it if you like, and hit send. We track the replies.",
  },
];

export function Steps({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={`grid gap-4 ${compact ? "" : "md:grid-cols-3"}`}>
      {STEPS.map((s, i) => (
        <li key={s.title} className="card flex gap-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-base font-bold text-white">{i + 1}</span>
          <div>
            <h3 className="font-semibold text-slate-900">{s.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PageHero({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro: string; children?: React.ReactNode }) {
  return (
    <section className="border-b border-slate-100 bg-gradient-to-b from-brand-50 to-white">
      <div className="container-page py-16 sm:py-20">
        {eyebrow && <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">{eyebrow}</p>}
        <h1 className="h1 mt-2 max-w-3xl">{title}</h1>
        <p className="lead mt-4 max-w-2xl">{intro}</p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

export function CtaBand({ title = "Your next event can pay for itself.", body = "Tell us about it. We'll find the sponsors and write the emails." }: { title?: string; body?: string }) {
  return (
    <section className="container-page mt-20">
      <div className="rounded-3xl bg-brand-800 px-6 py-12 text-center text-white sm:px-12">
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        <p className="mx-auto mt-3 max-w-xl text-brand-100">{body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/dashboard/events/new" className="btn bg-white text-brand-800 hover:bg-brand-50">Find sponsors for my event</Link>
          <Link href="/how-it-works" className="btn border border-brand-500 text-white hover:bg-brand-700">How it works</Link>
        </div>
      </div>
    </section>
  );
}

/** Clearly-labeled example. Not a real brand or real result. */
export function ExampleMatchCard() {
  return (
    <div className="card relative">
      <span className="badge absolute right-4 top-4 bg-amber-100 text-amber-800">Example only</span>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Possible sponsor</p>
      <div className="mt-1 flex items-baseline gap-3">
        <h3 className="text-lg font-bold text-slate-900">A local coffee brand</h3>
        <span className="text-2xl font-bold text-brand-700">82<span className="text-sm text-slate-400">/100</span></span>
      </div>
      <p className="mt-1 text-sm"><span className="badge bg-emerald-100 text-emerald-800">High confidence</span></p>
      <h4 className="mt-4 text-sm font-semibold text-slate-900">Why it fits</h4>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>They sponsor music and food events, like yours.</li>
        <li>They are active in your city.</li>
        <li>Your crowd (students, 18-24) is who they want to reach.</li>
      </ul>
      <h4 className="mt-4 text-sm font-semibold text-slate-900">Proof</h4>
      <p className="mt-1 text-sm text-slate-600">Sponsored a campus concert 3 months ago <span className="text-brand-700 underline">(source link)</span></p>
      <h4 className="mt-4 text-sm font-semibold text-slate-900">Not sure about</h4>
      <p className="mt-1 text-sm text-slate-600">Their budget. We&apos;ll ask in the email.</p>
    </div>
  );
}
