"use client";

import { useState } from "react";
import { SubmitButton } from "./SubmitButton";

const STEPS = ["The basics", "Your crowd", "Sponsors"];

const TYPE_IDEAS = ["Music festival", "Concert", "Tech meetup", "Hackathon", "Sports tournament", "Charity gala", "Food festival", "Campus event", "Cultural night", "Conference", "Fitness class", "Art show"];

export function EventWizard({ action }: { action: (f: FormData) => Promise<void> }) {
  const [step, setStep] = useState(0);
  const [type, setType] = useState("");

  return (
    <form action={action} className="card space-y-6 p-6">
      <ol className="flex gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand-600" : "bg-slate-200"}`} />
            <p className={`mt-1 text-xs ${i === step ? "font-semibold text-slate-900" : "text-slate-500"}`}>
              {i + 1}. {s}
            </p>
          </li>
        ))}
      </ol>

      {/* Step 1 */}
      <div className={step === 0 ? "space-y-4" : "hidden"}>
        <div>
          <label className="label" htmlFor="name">Event name</label>
          <input id="name" name="name" className="input" placeholder="Ballard Summer Music Fest" required minLength={2} />
        </div>
        <div>
          <label className="label" htmlFor="type">What kind of event is it?</label>
          <input id="type" name="type" className="input" placeholder="e.g. Music festival" required minLength={2} value={type} onChange={(e) => setType(e.target.value)} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {TYPE_IDEAS.map((t) => (
              <button type="button" key={t} onClick={() => setType(t)} className={`rounded-full border px-2.5 py-1 text-xs ${type === t ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                {t}
              </button>
            ))}
          </div>
          <p className="hint">Something unusual? Just describe it. We&apos;ll ask if we need more.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="city">City</label>
            <input id="city" name="city" className="input" placeholder="Seattle, WA" required minLength={2} />
          </div>
          <div>
            <label className="label" htmlFor="date">Date (optional)</label>
            <input id="date" name="date" type="date" className="input" />
          </div>
        </div>
      </div>

      {/* Step 2 */}
      <div className={step === 1 ? "space-y-4" : "hidden"}>
        <div>
          <label className="label" htmlFor="audienceSize">About how many people will come?</label>
          <input id="audienceSize" name="audienceSize" inputMode="numeric" className="input" placeholder="e.g. 500" />
        </div>
        <div>
          <label className="label" htmlFor="demographics">Who comes?</label>
          <textarea id="demographics" name="demographics" rows={3} className="input" placeholder="e.g. college students and young professionals, 18-34, love live music and food" />
          <p className="hint">Ages, interests, students, families, professionals. The more you share, the better the matches.</p>
        </div>
        <div>
          <label className="label" htmlFor="description">Describe your event in a sentence or two (optional)</label>
          <textarea id="description" name="description" rows={3} className="input" placeholder="An outdoor festival with 6 local bands, food trucks, and a craft market." />
        </div>
      </div>

      {/* Step 3 */}
      <div className={step === 2 ? "space-y-4" : "hidden"}>
        <div>
          <label className="label" htmlFor="needs">What do you need from sponsors?</label>
          <textarea id="needs" name="needs" rows={2} className="input" placeholder="e.g. cash to cover the stage, free drinks, raffle prizes" />
        </div>
        <div>
          <label className="label" htmlFor="packages">What can you offer sponsors? (optional)</label>
          <textarea id="packages" name="packages" rows={3} className="input" placeholder="e.g. logo on posters, a booth, a shout-out on stage, social posts" />
        </div>
        <div>
          <label className="label" htmlFor="budgetGoal">How much do you need to break even? (optional, USD)</label>
          <input id="budgetGoal" name="budgetGoal" inputMode="numeric" className="input" placeholder="e.g. 5000" />
          <p className="hint">Only you see this. It helps us track your progress.</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button type="button" className="btn-ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            className="btn-primary"
            onClick={(e) => {
              const form = (e.currentTarget as HTMLButtonElement).form!;
              const fields = form.querySelectorAll<HTMLInputElement>(step === 0 ? "#name, #type, #city" : "#audienceSize");
              for (const f of fields) if (!f.reportValidity()) return;
              setStep((s) => s + 1);
            }}
          >
            Next
          </button>
        ) : (
          <SubmitButton pendingText="Finding sponsors...">Find sponsors</SubmitButton>
        )}
      </div>
    </form>
  );
}
