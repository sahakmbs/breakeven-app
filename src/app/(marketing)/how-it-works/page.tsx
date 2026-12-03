import type { Metadata } from "next";
import { CtaBand, ExampleMatchCard, PageHero, Steps } from "@/components/marketing";

export const metadata: Metadata = {
  title: "How it works",
  description: "Tell us about your event. We find brands that fit, show you why, and write the emails. You approve. We send.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <>
      <PageHero eyebrow="How it works" title="From event idea to sponsor emails, in three steps." intro="You know your event. We know how to find sponsors. Here's what happens." />
      <section className="container-page mt-12">
        <Steps />
      </section>

      <section className="container-page mt-20 grid gap-10 lg:grid-cols-2">
        <div className="space-y-8">
          <div>
            <h2 className="h2">Step 1: Tell us about your event</h2>
            <p className="mt-3 text-slate-600">A short form asks for the basics:</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-600">
              <li>What kind of event it is</li>
              <li>The city and date</li>
              <li>How many people you expect, and who they are</li>
              <li>What you need from sponsors (cash, product, prizes, a venue)</li>
              <li>What you can offer them (logo on a banner, a booth, a shout-out)</li>
            </ul>
            <p className="mt-3 text-slate-600">Not sure about something? Skip it. We&apos;ll ask later if we need it.</p>
          </div>
          <div>
            <h2 className="h2">Step 2: See brands that fit, and why</h2>
            <p className="mt-3 text-slate-600">
              Our AI looks for brands that sponsor events like yours. For each one, you see a score out of 100, the reasons in plain words, and proof of what they sponsored recently, with links and dates.
            </p>
            <p className="mt-3 text-slate-600">Brands that signed up on Breakeven to sponsor events come first.</p>
          </div>
          <div>
            <h2 className="h2">Step 3: Approve the emails. We send them.</h2>
            <p className="mt-3 text-slate-600">
              We write a short, personal email to each brand. You read it, change it if you want, and press send. When a brand replies, it shows up on your deals board.
            </p>
            <p className="mt-3 text-slate-600">Want it hands-free? Turn on auto-send in settings. It only sends to matches we&apos;re confident about.</p>
          </div>
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <ExampleMatchCard />
        </div>
      </section>

      <section className="container-page mt-20">
        <h2 className="h2">What if the AI doesn&apos;t know?</h2>
        <p className="lead mt-3 max-w-3xl">
          Some events are unusual. Sometimes the details are thin. When that happens, we tell you. You&apos;ll see &ldquo;low confidence&rdquo; and a few quick questions. Answer them, and we search again. We never make up facts.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["High confidence", "Strong fit and recent proof. Good to send.", "bg-emerald-100 text-emerald-800"],
            ["Medium confidence", "Looks like a fit, but something is missing. Worth a look.", "bg-amber-100 text-amber-800"],
            ["Low confidence", "Not enough to go on. We'll ask you questions first.", "bg-slate-200 text-slate-700"],
          ].map(([t, b, c]) => (
            <div key={t} className="card">
              <span className={`badge ${c}`}>{t}</span>
              <p className="mt-2 text-sm text-slate-600">{b}</p>
            </div>
          ))}
        </div>
      </section>
      <CtaBand />
    </>
  );
}
