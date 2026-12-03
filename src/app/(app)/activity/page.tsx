import { requireUser } from "@/lib/session";
import { getFeed } from "@/lib/feed";
import { LiveFeed } from "@/components/LiveFeed";
import { PageTitle } from "@/components/ui";

export default async function ActivityPage() {
  const user = await requireUser("/activity");
  const feed = await getFeed({ userId: user.id, all: false }, 50);
  return (
    <div className="max-w-3xl">
      <PageTitle title="Live activity" intro="Everything happening with your events, as it happens: research, emails, replies." />
      <div className="card">
        <LiveFeed initial={feed} limit={50} />
      </div>
    </div>
  );
}
