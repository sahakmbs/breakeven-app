import type { Metadata } from "next";
import { CtaBand, PageHero } from "@/components/marketing";
import { JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Simple answers about how Breakeven Events finds sponsors for your event.",
  alternates: { canonical: "/faq" },
};

const faqs: [string, string][] = [
  ["What is Breakeven?", "A tool that finds sponsors for your event. You tell us about the event. We find brands that fit, write the emails, and track the replies."],
  ["What does \"break even\" mean here?", "Your event costs money. Sponsors can pay part of it, in cash or in free products. When sponsors cover your costs, your event breaks even."],
  ["Will you send emails without asking me?", "No. By default, every email waits for your OK. You can turn on auto-send in settings. Even then, it only sends to matches we're confident about."],
  ["How do you pick brands?", "We look at what kind of event it is, the city, who's coming, how big it is, and what each brand sponsored recently. You see the score and every reason."],
  ["Is the AI always right?", "No, and we don't pretend it is. When we're not sure, we say so, show a confidence level, and ask you questions instead of guessing."],
  ["Where does the proof come from?", "Public sources, like news articles and brand announcements. Each piece of proof has a link and a date, so you can check it."],
  ["Do I need my computer on?", "No. Everything runs online. Research and emails keep going when your laptop is closed."],
  ["What kinds of events work?", "Most kinds: festivals, concerts, meetups, sports, charity galas, campus and cultural events. Unusual events work too. We'll just ask a few more questions."],
  ["I'm a brand. Can I join?", "Yes. Apply on the For Brands page. We review every brand, then show you events that fit."],
  ["How much does it cost?", "Pricing is coming soon. We'll tell you before anything costs money."],
];

export default function FaqPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
        }}
      />
      <PageHero eyebrow="FAQ" title="Questions? Simple answers." intro="If you don't see your question here, sign up and ask us from your dashboard." />
      <section className="container-page mt-12 max-w-3xl space-y-3">
        {faqs.map(([q, a]) => (
          <details key={q} className="card group">
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-slate-900">
              {q}
              <span className="ml-4 text-brand-700 transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-slate-600">{a}</p>
          </details>
        ))}
      </section>
      <CtaBand />
    </>
  );
}
