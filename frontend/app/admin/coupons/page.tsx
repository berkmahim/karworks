import { auth } from "@clerk/nextjs/server";
import { AdminCouponsPanel } from "@/components/admin/admin-coupons-panel";
import { fetchAdminCoupons, fetchAdminMe } from "@/lib/api";
export default async function AdminCouponsPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, coupons] = token
    ? await Promise.all([fetchAdminMe(token), fetchAdminCoupons(token)])
    : [null, []];
  if (!currentAdmin) return null;
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <section className="border-b border-border pb-7">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          {" "}
          Credits{" "}
        </p>{" "}
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {" "}
          Credits & coupons{" "}
        </h1>{" "}
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          {" "}
          Create credit coupons and review redemption state. Per-user credit
          adjustments live on each user detail page.{" "}
        </p>{" "}
      </section>{" "}
      <AdminCouponsPanel coupons={coupons} currentAdmin={currentAdmin} />{" "}
    </div>
  );
}
