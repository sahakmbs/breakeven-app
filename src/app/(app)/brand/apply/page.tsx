import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { applyAsBrand } from "@/app/actions";
import { PageTitle } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata: Metadata = { title: "Apply as a brand" };

export default async function BrandApplyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser("/brand/apply");
  const sp = await searchParams;
  const brand = await db.brand.findFirst({ where: { ownerUserId: user.id } });
  return (
    <div className="max-w-2xl">
      <PageTitle
        title={brand ? "Your brand profile" : "Apply as a brand"}
        intro={brand ? "Keep this up to date so we match you with the right events." : "Tell us who you want to reach. We review every brand, then show you events that fit."}
      />
      {sp.error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Please add your brand name.</p>}
      <form action={applyAsBrand} className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="name">Brand name</label>
            <input id="name" name="name" required defaultValue={brand?.name ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="website">Website</label>
            <input id="website" name="website" defaultValue={brand?.website ?? ""} className="input" placeholder="https://" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="industry">Industry</label>
            <input id="industry" name="industry" defaultValue={brand?.industry ?? ""} className="input" placeholder="e.g. Energy drinks" />
          </div>
          <div>
            <label className="label" htmlFor="contactEmail">Email for sponsorship requests</label>
            <input id="contactEmail" name="contactEmail" type="email" defaultValue={brand?.contactEmail ?? user.email} className="input" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="description">What does your brand do?</label>
          <textarea id="description" name="description" rows={2} defaultValue={brand?.description ?? ""} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="targetAudience">Who do you want to reach?</label>
          <textarea id="targetAudience" name="targetAudience" rows={2} defaultValue={brand?.targetAudience ?? ""} className="input" placeholder="e.g. college students, 18-24, fitness and outdoor fans" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="regions">Cities or regions</label>
            <input id="regions" name="regions" defaultValue={brand?.regions.join(", ") ?? ""} className="input" placeholder="Seattle, Portland, or national" />
            <p className="hint">Separate with commas.</p>
          </div>
          <div>
            <label className="label" htmlFor="interests">Event types you like</label>
            <input id="interests" name="interests" defaultValue={brand?.interests.join(", ") ?? ""} className="input" placeholder="music, sports, tech, food, community" />
            <p className="hint">Separate with commas.</p>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="budgetRange">Typical sponsorship budget (optional)</label>
          <input id="budgetRange" name="budgetRange" defaultValue={brand?.budgetRange ?? ""} className="input" placeholder="e.g. Free product, or $500-$5,000" />
        </div>
        <SubmitButton pendingText="Saving...">{brand ? "Save profile" : "Send application"}</SubmitButton>
      </form>
    </div>
  );
}
