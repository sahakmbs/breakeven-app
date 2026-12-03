import type { Metadata } from "next";
import Link from "next/link";
import { CtaBand, PageHero } from "@/components/marketing";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Breakeven Events pricing is coming soon. Join early. We'll tell you before anything costs money.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Pricing is coming soon." intro="We're still setting it up. Join early, and we'll tell you before anything costs money. No surprise charges.">
        <Link href="/dashboard/events/new" className="btn-primary px-6 py-3 text-base">Join early</Link>
      </PageHero>
      <section className="container-page mt-12 grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="text-lg font-bold text-slate-900">For organizers</h2>
          <p className="mt-2 text-slate-600">Plans for events of every size. Details coming soon.</p>
        </div>
        <div className="card">
          <h2 className="text-lg font-bold text-slate-900">For brands</h2>
          <p className="mt-2 text-slate-600">Plans for brands that sponsor events. Details coming soon.</p>
        </div>
      </section>
      <CtaBand />
    </>
  );
}
