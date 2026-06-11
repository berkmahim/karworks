import { auth } from "@clerk/nextjs/server";
import { Activity, BriefcaseBusiness, Flag, Ticket, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchAdminOverview } from "@/lib/api";
const EMPTY_OVERVIEW = {
  totalUsers: 0,
  candidateUsers: 0,
  recruiterUsers: 0,
  organizations: 0,
  jobPostings: 0,
  interviews: 0,
  completedInterviews: 0,
  flaggedInterviews: 0,
  activeCoupons: 0,
  platformAdmins: 0,
};
export default async function AdminOverviewPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const overview = token ? await fetchAdminOverview(token) : null;
  const data = overview ?? EMPTY_OVERVIEW;
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <section className="flex flex-col gap-3 border-b border-border pb-7">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          {" "}
          Platform Admin{" "}
        </p>{" "}
        <div className="max-w-3xl">
          {" "}
          <h1 className="text-3xl font-semibold tracking-tight">
            {" "}
            Operator overview{" "}
          </h1>{" "}
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {" "}
            Monitor platform scale, support risk signals, and the current admin
            roster. This is the foundation for user, organization, credits,
            audit, config, moderation, and system-health tools.{" "}
          </p>{" "}
        </div>{" "}
      </section>{" "}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {" "}
        <MetricCard
          label="Total users"
          value={data.totalUsers}
          detail={`${data.candidateUsers} candidates / ${data.recruiterUsers} recruiters`}
          icon={<Users className="h-4 w-4" />}
        />{" "}
        <MetricCard
          label="Organizations"
          value={data.organizations}
          detail="Clerk org snapshots from webhooks"
          icon={<BriefcaseBusiness className="h-4 w-4" />}
        />{" "}
        <MetricCard
          label="Interviews"
          value={data.interviews}
          detail={`${data.completedInterviews} completed`}
          icon={<Activity className="h-4 w-4" />}
        />{" "}
        <MetricCard
          label="Flagged"
          value={data.flaggedInterviews}
          detail="Manual moderation queue"
          icon={<Flag className="h-4 w-4" />}
        />{" "}
        <MetricCard
          label="Coupons"
          value={data.activeCoupons}
          detail={`${data.platformAdmins} admin roster rows`}
          icon={<Ticket className="h-4 w-4" />}
        />{" "}
      </section>{" "}
      <section className="grid gap-4 lg:grid-cols-3">
        {" "}
        {[
          ["Core management", "Users, organizations, credits, and coupons."],
          [
            "Analytics and audit",
            "Platform-wide activity, exports, and write traces.",
          ],
          [
            "Moderation and ops",
            "Flagged interviews, failed evaluations, and system health.",
          ],
        ].map(([title, body]) => (
          <Card key={title} className="border-border bg-card/80">
            {" "}
            <CardHeader>
              {" "}
              <CardTitle className="text-sm">{title}</CardTitle>{" "}
            </CardHeader>{" "}
            <CardContent>
              {" "}
              <p className="text-sm leading-6 text-muted-foreground">
                {body}
              </p>{" "}
            </CardContent>{" "}
          </Card>
        ))}{" "}
      </section>{" "}
    </div>
  );
}
function MetricCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="border-border bg-card/85">
      {" "}
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        {" "}
        <CardTitle className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {" "}
          {label}{" "}
        </CardTitle>{" "}
        <div className="text-muted-foreground">{icon}</div>{" "}
      </CardHeader>{" "}
      <CardContent>
        {" "}
        <p className="text-3xl font-semibold tracking-tight">{value}</p>{" "}
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>{" "}
      </CardContent>{" "}
    </Card>
  );
}
