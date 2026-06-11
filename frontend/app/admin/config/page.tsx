import { auth } from "@clerk/nextjs/server";
import { PlatformSettingsPanel } from "@/components/admin/platform-settings-panel";
import { fetchAdminMe, fetchPlatformSettings } from "@/lib/api";
export default async function AdminConfigPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, settings] = token
    ? await Promise.all([fetchAdminMe(token), fetchPlatformSettings(token)])
    : [null, []];
  if (!currentAdmin) return null;
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <section className="border-b border-border pb-7">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          {" "}
          Runtime config{" "}
        </p>{" "}
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {" "}
          Platform settings{" "}
        </h1>{" "}
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          {" "}
          Inspect and override safe runtime flags without redeploying. Changes
          are audited under the platform tenant.{" "}
        </p>{" "}
      </section>{" "}
      <PlatformSettingsPanel
        settings={settings}
        currentAdmin={currentAdmin}
      />{" "}
    </div>
  );
}
