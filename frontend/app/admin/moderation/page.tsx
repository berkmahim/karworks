import { auth } from "@clerk/nextjs/server";
import { ModerationPanel } from "@/components/admin/moderation-panel";
import { fetchAdminMe, fetchFlaggedInterviews } from "@/lib/api";

export default async function AdminModerationPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, flagged] = token
    ? await Promise.all([fetchAdminMe(token), fetchFlaggedInterviews(token)])
    : [null, []];
  if (!currentAdmin) return null;

  return (
    <div className="flex flex-col gap-7">
      <section className="border-b border-border pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          Trust &amp; safety
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Moderation
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Soft-flag interviews for human review (suspected impersonation,
          abuse, or disputes). Flags never delete data; every flag and unflag
          is audited under the platform tenant.
        </p>
      </section>
      <ModerationPanel flagged={flagged} currentAdmin={currentAdmin} />
    </div>
  );
}
