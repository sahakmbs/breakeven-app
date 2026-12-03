import { requireUser } from "@/lib/session";
import { saveOrganizerSettings } from "@/app/actions";
import { PageTitle } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const user = await requireUser("/dashboard/settings");
  const sp = await searchParams;
  return (
    <div className="max-w-2xl">
      <PageTitle title="Settings" intro="Your name and how we send emails for you." />
      {sp.saved && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Saved.</p>}
      <form action={saveOrganizerSettings} className="card space-y-5">
        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input id="name" name="name" defaultValue={user.name ?? ""} className="input" placeholder="Used to sign your pitch emails" />
        </div>
        <div>
          <label className="label" htmlFor="organization">Organization (optional)</label>
          <input id="organization" name="organization" defaultValue={user.organization ?? ""} className="input" placeholder="e.g. Ballard Music Collective" />
        </div>
        <div className="rounded-lg border border-slate-200 p-4">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="autoSend" defaultChecked={user.autoSend} className="mt-1 h-4 w-4 accent-brand-700" />
            <span>
              <span className="font-medium text-slate-900">Auto-send pitches</span>
              <span className="block text-sm text-slate-600">
                Off (recommended): every email waits for your OK. On: we send pitches for you, but only to matches with medium or high confidence and a known contact email. Low-confidence matches always wait for you.
              </span>
            </span>
          </label>
        </div>
        <SubmitButton pendingText="Saving...">Save settings</SubmitButton>
      </form>
    </div>
  );
}
