import Link from "next/link";
import { CtaBand, ExampleMatchCard, Steps } from "@/components/marketing";

export default function HomePage() {
  return (
    <>
      <section className="bg-gradient-to-b from-brand-50 via-white to-white">
        <div className="container-page grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="badge bg-brand-100 text-brand-800">For event organizers</p>
            <h1 className="h1 mt-4">Get sponsors for your event. Break even.</h1>
            <p className="lead mt-5 max-w-xl">
              Tell us about your event. We find brands that fit, show you why, and write the emails. You approve. We send.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/dashboard/events/new" className="btn-primary px-6 py-3 text-base">Find sponsors for my event</Link>
              <Link href="/how-it-works" className="btn-secondary px-6 py-3 text-base">See how it works</Link>
            </div>
            <p className="mt-4 text-sm text-slate-500">Nothing is sent without your OK.</p>
          </div>
          <ExampleMatchCard />
        </div>
      </section>

      <section className="container-page mt-8">
        <h2 className="h2 max-w-2xl">Sponsors can cover your costs. Finding them is the hard part.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["You don't know who to ask.", "There are thousands of brands. Only a few are a good fit for your event."],
            ["Pitches take hours.", "Every email needs to be personal, or it gets ignored."],
            ["Replies get lost.", "Following up across a busy inbox is hard to keep track of."],
          ].map(([t, b]) => (
            <div key={t} className="card">
              <h3 className="font-semibold text-slate-900">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{b}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-lg font-medium text-slate-800">Breakeven does this work for you.</p>
      </section>

      <section id="how" className="container-page mt-20">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">How it works</p>
        <h2 className="h2 mt-2">Three steps. That&apos;s it.</h2>
        <div className="mt-8">
          <Steps />
        </div>
      </section>

      <section className="container-page mt-20 grid gap-10 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Honest by design</p>
          <h2 className="h2 mt-2">We show our work.</h2>
          <p className="lead mt-4">You should know why a brand is on your list. So we tell you.</p>
        </div>
        <ul className="space-y-4">
          {[
            ["A score with reasons", "Every brand gets a score out of 100, with the reasons in plain words."],
            ["Proof, with links", "Recent sponsorships, campaigns, or news, with the date and the source."],
            ["We say when we're not sure", "If your event is unusual or details are missing, we show low confidence and ask you a quick question. We don't guess."],
            ["You stay in control", "Every email waits for your OK. You can turn on auto-send later if you want."],
          ].map(([t, b]) => (
            <li key={t} className="flex gap-3">
              <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800">✓</span>
              <div>
                <h3 className="font-semibold text-slate-900">{t}</h3>
                <p className="text-sm text-slate-600">{b}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page mt-20 grid gap-4 md:grid-cols-2">
        <div className="card">
          <h3 className="text-xl font-bold text-slate-900">Running an event?</h3>
          <p className="mt-2 text-slate-600">Festivals, meetups, tournaments, galas, campus events, cultural nights. Big or small.</p>
          <Link href="/for-organizers" className="btn-primary mt-4">For organizers</Link>
        </div>
        <div className="card">
          <h3 className="text-xl font-bold text-slate-900">A brand looking for events?</h3>
          <p className="mt-2 text-slate-600">Tell us who you want to reach. We&apos;ll bring you events that fit.</p>
          <Link href="/for-brands" className="btn-secondary mt-4">For brands</Link>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
