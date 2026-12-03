import { createEvent } from "@/app/actions";
import { EventWizard } from "@/components/EventWizard";
import { PageTitle } from "@/components/ui";

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title="Tell us about your event" intro="Three quick steps. Only the basics are required. We start looking for sponsors as soon as you finish." />
      {sp.error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Please fill in the event name, type, and city.</p>}
      <EventWizard action={createEvent} />
    </div>
  );
}
