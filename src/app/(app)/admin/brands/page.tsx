import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { reviewBrand } from "@/app/actions";
import { Empty, PageTitle, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default async function AdminBrandsPage() {
  await requireAdmin();
  const [pending, others] = await Promise.all([
    db.brand.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { owner: true } }),
    db.brand.findMany({ where: { status: { not: "PENDING" } }, orderBy: [{ source: "asc" }, { name: "asc" }], include: { _count: { select: { evidence: true, matches: true } } }, take: 300 }),
  ]);
  return (
    <>
      <PageTitle title="Brands" intro="Approve brand applications. Approved brands are matched to events first." />
      <h2 className="mb-3 text-lg font-semibold text-slate-900">Waiting for review ({pending.length})</h2>
      {pending.length === 0 ? (
        <Empty title="All caught up" body="No brand applications waiting." />
      ) : (
        <div className="space-y-3">
          {pending.map((b) => (
            <article key={b.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{b.name}</h3>
                  <p className="text-sm text-slate-500">{[b.industry, b.website, b.contactEmail, b.owner?.email].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="flex gap-2">
                  <form action={reviewBrand}>
                    <input type="hidden" name="brandId" value={b.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <SubmitButton pendingText="...">Approve</SubmitButton>
                  </form>
                  <form action={reviewBrand}>
                    <input type="hidden" name="brandId" value={b.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <SubmitButton className="btn-danger" pendingText="...">Reject</SubmitButton>
                  </form>
                </div>
              </div>
              {b.description && <p className="mt-2 text-sm text-slate-700">{b.description}</p>}
              <p className="mt-2 text-sm text-slate-600"><b>Audience:</b> {b.targetAudience || "-"} · <b>Regions:</b> {b.regions.join(", ") || "-"} · <b>Likes:</b> {b.interests.join(", ") || "-"} · <b>Budget:</b> {b.budgetRange || "-"}</p>
            </article>
          ))}
        </div>
      )}
      <h2 className="mb-3 mt-10 text-lg font-semibold text-slate-900">All brands ({others.length})</h2>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr><th className="p-3">Name</th><th className="p-3">Source</th><th className="p-3">Status</th><th className="p-3">Proof</th><th className="p-3">Matches</th></tr>
          </thead>
          <tbody>
            {others.map((b) => (
              <tr key={b.id} className="border-t border-slate-100">
                <td className="p-3 font-medium text-slate-900">{b.name} {b.isSample && <span className="badge ml-1 bg-amber-100 text-amber-800">Sample</span>}</td>
                <td className="p-3 text-slate-600">{b.source.toLowerCase()}</td>
                <td className="p-3"><StatusBadge status={b.status} /></td>
                <td className="p-3 text-slate-600">{b._count.evidence}</td>
                <td className="p-3 text-slate-600">{b._count.matches}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
