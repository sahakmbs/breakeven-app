import { requireAdmin } from "@/lib/session";
import { getFeed } from "@/lib/feed";
import { LiveFeed } from "@/components/LiveFeed";
import { PageTitle } from "@/components/ui";

export default async function AdminActivityPage() {
  const admin = await requireAdmin();
  const feed = await getFeed({ userId: admin.id, all: true }, 100);
  return (
    <div className="max-w-3xl">
      <PageTitle title="All activity" intro="Everything happening across the platform, live." />
      <div className="card">
        <LiveFeed initial={feed} scope="all" limit={100} />
      </div>
    </div>
  );
}
