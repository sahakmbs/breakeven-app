import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { saveAdminSettings } from "@/app/actions";
import { PageTitle } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const s = await getSettings();
  const sp = await searchParams;
  return (
    <div className="max-w-2xl">
      <PageTitle title="Admin settings" intro="Platform-wide limits and safety switches." />
      {sp.saved && <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Saved.</p>}
      <form action={saveAdminSettings} className="card space-y-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="autoSendAllowed" defaultChecked={s.autoSendAllowed === "true"} className="mt-1 h-4 w-4 accent-brand-700" />
          <span>
            <span className="font-medium text-slate-900">Allow auto-send</span>
            <span className="block text-sm text-slate-600">Turn off to make every email wait for approval, for everyone.</span>
          </span>
        </label>
        <div>
          <label className="label" htmlFor="maxMatchesPerEvent">Max matches per event</label>
          <input id="maxMatchesPerEvent" name="maxMatchesPerEvent" type="number" min={1} max={50} defaultValue={s.maxMatchesPerEvent} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="minScoreToDraft">Minimum score to write a pitch automatically</label>
          <input id="minScoreToDraft" name="minScoreToDraft" type="number" min={0} max={100} defaultValue={s.minScoreToDraft} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="dailySendLimit">Max emails per organizer per day</label>
          <input id="dailySendLimit" name="dailySendLimit" type="number" min={1} max={500} defaultValue={s.dailySendLimit} className="input" />
        </div>
        <SubmitButton pendingText="Saving...">Save</SubmitButton>
      </form>
    </div>
  );
}
