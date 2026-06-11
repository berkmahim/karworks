import { auth } from "@clerk/nextjs/server";
import { AdminRoster } from "@/components/admin/admin-roster";
import { fetchAdminMe, fetchPlatformAdmins } from "@/lib/api";
export default async function AdminRosterPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, admins] = token
    ? await Promise.all([fetchAdminMe(token), fetchPlatformAdmins(token)])
    : [null, []];
  if (!currentAdmin) {
    return null;
  }
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <section className="border-b border-border pb-7">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          {" "}
          Access control{" "}
        </p>{" "}
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {" "}
          Platform admins{" "}
        </h1>{" "}
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          {" "}
          Manage persistent operator access. The initial break-glass list still
          comes from ADMIN_USER_IDS and is intentionally not editable here.{" "}
        </p>{" "}
      </section>{" "}
      <AdminRoster admins={admins} currentAdmin={currentAdmin} />{" "}
    </div>
  );
}
