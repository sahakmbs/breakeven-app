import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero } from "@/components/marketing";

export const metadata: Metadata = {
  title: "For brands",
  description: "Meet your customers at events they already love. Tell us who you want to reach, and we bring you events that fit.",
  alternates: { canonical: "/for-brands" },
};

export default function ForBrandsPage() {
  return (
    <>
      <PageHero eyebrow="For brands and sponsors" title="Meet your customers at events they love." intro="Tell us who you want to reach and where. We bring you events that fit, with the details you need to decide fast.">
        <Link href="/brand/apply" className="btn-primary px-6 py-3 text-base">Apply as a brand</Link>
        <Link href="/faq" className="btn-secondary px-6 py-3 text-base">Questions</Link>
      </PageHero>
      <section className="container-page mt-12">
        <h2 className="h2">How it works for brands</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ["Apply", "Tell us about your brand, your audience, and the cities you care about. Takes a few minutes."],
            ["Get approved", "We check every brand by hand. This keeps the network trusted for everyone."],
            ["See matching events", "Events that fit show up in your portal. Say you're interested, and the organizer hears from you."],
          ].map(([t, b], i) => (
            <li key={t} className="card flex gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 font-bold text-white">{i + 1}</span>
              <div>
                <h3 className="font-semibold text-slate-900">{t}</h3>
                <p className="mt-1 text-sm text-slate-600">{b}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="container-page mt-16 grid gap-4 md:grid-cols-3">
        {[
          ["Better fit", "Only events that match your audience and region."],
          ["First in line", "Signed-up brands are shown to organizers first."],
          ["Clear details", "Who's coming, how many, and what the organizer offers."],
        ].map(([t, b]) => (
          <div key={t} className="card">
            <h3 className="font-semibold text-slate-900">{t}</h3>
            <p className="mt-1 text-sm text-slate-600">{b}</p>
          </div>
        ))}
      </section>
      <CtaBand title="Find events your customers already love." body="Apply in a few minutes. We review every brand." />
    </>
  );
}
