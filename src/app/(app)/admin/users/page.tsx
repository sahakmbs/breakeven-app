import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { setUserRole } from "@/app/actions";
import { PageTitle } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";

export default async function AdminUsersPage() {
  await requireAdmin();
  const users = await db.user.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { events: true } } }, take: 500 });
  return (
    <>
      <PageTitle title="Users" intro="Everyone who has signed in." />
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr><th className="p-3">Email</th><th className="p-3">Name</th><th className="p-3">Events</th><th className="p-3">Auto-send</th><th className="p-3">Joined</th><th className="p-3">Role</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="p-3 font-medium text-slate-900">{u.email}</td>
                <td className="p-3 text-slate-600">{u.name || "-"}</td>
                <td className="p-3 text-slate-600">{u._count.events}</td>
                <td className="p-3 text-slate-600">{u.autoSend ? "On" : "Off"}</td>
                <td className="p-3 text-slate-600">{u.createdAt.toLocaleDateString()}</td>
                <td className="p-3">
                  <form action={setUserRole} className="flex gap-2">
                    <input type="hidden" name="userId" value={u.id} />
                    <select name="role" defaultValue={u.role} className="input py-1 text-xs" aria-label={`Role for ${u.email}`}>
                      <option value="ORGANIZER">Organizer</option>
                      <option value="BRAND">Brand</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    <SubmitButton className="btn-secondary py-1 text-xs" pendingText="...">Save</SubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
