import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero, Steps } from "@/components/marketing";

export const metadata: Metadata = {
  title: "For event organizers",
  description: "Find sponsors for your event without the guesswork. We find brands that fit, write the pitches, and track replies.",
  alternates: { canonical: "/for-organizers" },
};

const benefits = [
  ["Know who to ask", "A short list of brands that fit your event, not a giant spreadsheet."],
  ["Know why", "Every brand comes with plain reasons and proof of recent sponsorships."],
  ["Save hours", "We write a personal pitch for each brand. You just review it."],
  ["Never lose a reply", "Replies land on your deals board, so nothing slips."],
  ["Stay in control", "Nothing is sent without your OK, unless you turn on auto-send."],
  ["Any kind of event", "Festivals, meetups, tournaments, galas, campus and cultural events."],
];

export default function ForOrganizersPage() {
  return (
    <>
      <PageHero eyebrow="For event organizers" title="Spend less time chasing sponsors. More time on your event." intro="Sponsors can cover your costs, so your event breaks even or better. We do the finding, the writing, and the tracking.">
        <Link href="/dashboard/events/new" className="btn-primary px-6 py-3 text-base">Add my event</Link>
        <Link href="/how-it-works" className="btn-secondary px-6 py-3 text-base">How it works</Link>
      </PageHero>
      <section className="container-page mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {benefits.map(([t, b]) => (
          <div key={t} className="card">
            <h2 className="font-semibold text-slate-900">{t}</h2>
            <p className="mt-1 text-sm text-slate-600">{b}</p>
          </div>
        ))}
      </section>
      <section className="container-page mt-20">
        <h2 className="h2">How it works</h2>
        <div className="mt-6">
          <Steps />
        </div>
      </section>
      <section className="container-page mt-20">
        <h2 className="h2">What you get in your dashboard</h2>
        <ul className="mt-6 grid gap-3 text-slate-700 sm:grid-cols-2">
          <li className="card">📋 <b>Your events</b>, with a simple form to add a new one.</li>
          <li className="card">🎯 <b>Matches</b>, with scores, reasons, and proof.</li>
          <li className="card">✉️ <b>Outreach queue</b>: read, edit, approve, send.</li>
          <li className="card">🗂️ <b>Deals board</b>: suggested, contacted, replied, negotiating, won, lost.</li>
          <li className="card">⚡ <b>Live activity</b>: see what&apos;s happening as it happens.</li>
          <li className="card">⚙️ <b>Settings</b>: approve-first or auto-send. Your call.</li>
        </ul>
      </section>
      <CtaBand />
    </>
  );
}
