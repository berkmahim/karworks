import { auth } from "@clerk/nextjs/server";
import { OrgRequired } from "@/components/recruiter/org-required";
import { AuditLogView } from "@/components/recruiter/audit-log-view";
import { fetchAuditLog } from "@/lib/api";
export default async function RecruiterAuditPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) return <OrgRequired />;
  const token = await getToken();
  const initialPage = token
    ? await fetchAuditLog(token, { page: 1, pageSize: 50 })
    : { rows: [], total: 0, page: 1, pageSize: 50 };
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <section className="border-b border-border pb-6">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {" "}
          Audit{" "}
        </p>{" "}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          Organization activity log{" "}
        </h1>{" "}
        <p className="mt-2 text-sm text-muted-foreground">
          {" "}
          Filter, paginate, and export audit events for the active organization.
          Exports are themselves recorded for traceability.{" "}
        </p>{" "}
      </section>{" "}
      <AuditLogView initialPage={initialPage} />{" "}
    </div>
  );
}
