import { auth } from "@clerk/nextjs/server";
import { OrgRequired } from "@/components/recruiter/org-required";
import { fetchAuditLog } from "@/lib/api";

export default async function RecruiterAuditPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) return <OrgRequired />;
  const token = await getToken();
  const rows = token ? await fetchAuditLog(token) : [];

  return (
    <div className="flex flex-col gap-6">
      <section className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Audit
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          Organization activity log
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Recent admin, job, candidate, and export events for the active
          organization.
        </p>
      </section>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            No audit events yet, or your organization role cannot view them.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Time</th>
                <th className="px-4 py-3 text-left">Action</th>
                <th className="px-4 py-3 text-left">Target</th>
                <th className="px-4 py-3 text-left">Actor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium text-foreground">
                    {row.action}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.targetType}:{row.targetId}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.actorUserId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
