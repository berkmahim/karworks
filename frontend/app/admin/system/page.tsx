import { auth } from "@clerk/nextjs/server";
import { SystemPanel } from "@/components/admin/system-panel";
import { fetchAdminMe, fetchAdminSystemHealth } from "@/lib/api";

export default async function AdminSystemPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, health] = token
    ? await Promise.all([fetchAdminMe(token), fetchAdminSystemHealth(token)])
    : [null, null];
  if (!currentAdmin) return null;

  return (
    <div className="flex flex-col gap-7">
      <section className="border-b border-border pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          Operations
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">System</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Evaluation pipeline health: queue depth, interviews by evaluation
          state, and recent hard failures with one-click requeue. Requeues are
          audited under the platform tenant.
        </p>
      </section>
      {health ? (
        <SystemPanel health={health} currentAdmin={currentAdmin} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Could not load system health from the backend.
        </p>
      )}
    </div>
  );
}
