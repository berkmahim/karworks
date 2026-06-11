"use client";
import { Activity, Briefcase, Target, Users } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import {
  INTERVIEW_CATEGORY_LABELS,
  type RecruiterAnalyticsSummary,
  type RecruiterAnalyticsWeekly,
} from "@/lib/api"; /** * Shared recruiter analytics panel — used by the org-wide dashboard * (`/recruiter`) and the per-job drill-down (`/recruiter/jobs/[id]`). * * Marked `"use client"` because the recharts widgets need a browser DOM * for the responsive container. Header tiles and the funnel/pipeline * panels are pure markup and would happily server-render — keeping * everything together saves the consumer one import. */
export function RecruiterAnalyticsPanel({
  analytics,
}: {
  analytics: RecruiterAnalyticsSummary | null;
}) {
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <FunnelAndStagePanels analytics={analytics} />{" "}
      <WeeklyActivityChart data={analytics?.weeklyActivity ?? []} />{" "}
    </div>
  );
}
function FunnelAndStagePanels({
  analytics,
}: {
  analytics: RecruiterAnalyticsSummary | null;
}) {
  const maxBucket =
    analytics?.scoreBuckets.reduce(
      (max, bucket) => Math.max(max, bucket.count),
      0,
    ) ?? 0;
  return (
    <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      {" "}
      <Card className="border-border bg-card">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="flex items-center gap-2 text-sm">
            {" "}
            <Activity className="h-4 w-4 text-primary" /> Funnel Health{" "}
            <InfoHint content="Top-line health of this pipeline: how many candidates finish, how many have completed versus started, and how many job postings have expired." />{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {" "}
          <MetricTile
            icon={<Target className="h-4 w-4" />}
            label="Completion Rate"
            value={analytics ? `${analytics.completionRate}%` : "—"}
          />{" "}
          <MetricTile
            icon={<Users className="h-4 w-4" />}
            label="Completed"
            value={
              analytics
                ? `${analytics.completedCandidates}/${analytics.totalCandidates}`
                : "—"
            }
          />{" "}
          <MetricTile
            icon={<Briefcase className="h-4 w-4" />}
            label="Expired Jobs"
            value={analytics ? String(analytics.expiredJobs) : "—"}
          />{" "}
        </CardContent>{" "}
        <CardContent className="grid gap-5 border-t border-border pt-5 md:grid-cols-2">
          {" "}
          <div className="space-y-3">
            {" "}
            <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              {" "}
              Pipeline{" "}
              <InfoHint content="How many candidates currently sit in each pipeline stage (New, Shortlisted, Advanced, Rejected, Hired)." />{" "}
            </p>{" "}
            <div className="space-y-2">
              {" "}
              {(analytics?.pipeline ?? []).map((item) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between rounded-sm border border-border bg-background/40 px-3 py-2"
                >
                  {" "}
                  <span className="text-sm text-muted-foreground">
                    {" "}
                    {formatPipelineStatus(item.status)}{" "}
                  </span>{" "}
                  <span className="text-sm font-semibold text-foreground">
                    {" "}
                    {item.count}{" "}
                  </span>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>{" "}
          <div className="space-y-3">
            {" "}
            <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              {" "}
              Score Distribution{" "}
              <InfoHint content="How candidates' overall scores spread across score bands — the bar length shows how many candidates fall in each range." />{" "}
            </p>{" "}
            <div className="space-y-3">
              {" "}
              {(analytics?.scoreBuckets ?? []).map((bucket) => (
                <div key={bucket.label} className="space-y-1">
                  {" "}
                  <div className="flex items-center justify-between text-xs">
                    {" "}
                    <span className="text-muted-foreground">
                      {bucket.label}
                    </span>{" "}
                    <span className="font-medium text-foreground">
                      {" "}
                      {bucket.count}{" "}
                    </span>{" "}
                  </div>{" "}
                  <div className="h-2 rounded-full bg-muted">
                    {" "}
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{
                        width:
                          maxBucket > 0
                            ? `${Math.max(8, (bucket.count / maxBucket) * 100)}%`
                            : "0%",
                      }}
                    />{" "}
                  </div>{" "}
                </div>
              ))}{" "}
            </div>{" "}
          </div>{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="border-border bg-card">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="flex items-center gap-2 text-sm">
            {" "}
            Stage Completion{" "}
            <InfoHint content="For each interview stage, how many candidates have finished it versus reached it, plus the average score for that stage." />{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="space-y-3">
          {" "}
          {(analytics?.stages ?? []).map((stage) => {
            const completion =
              stage.total > 0
                ? Math.round((stage.completed / stage.total) * 100)
                : 0;
            return (
              <div
                key={stage.category}
                className="rounded-sm border border-border bg-background/40 p-3"
              >
                {" "}
                <div className="flex items-center justify-between gap-3">
                  {" "}
                  <div>
                    {" "}
                    <p className="text-sm font-medium text-foreground">
                      {" "}
                      {INTERVIEW_CATEGORY_LABELS[stage.category]}{" "}
                    </p>{" "}
                    <p className="text-xs text-muted-foreground">
                      {" "}
                      {stage.completed}/{stage.total} complete{" "}
                    </p>{" "}
                  </div>{" "}
                  <p className="text-sm font-semibold text-foreground">
                    {" "}
                    {stage.averageScore ?? "—"}{" "}
                  </p>{" "}
                </div>{" "}
                <div className="mt-3 h-2 rounded-full bg-muted">
                  {" "}
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${completion}%` }}
                  />{" "}
                </div>{" "}
              </div>
            );
          })}{" "}
        </CardContent>{" "}
      </Card>{" "}
    </section>
  );
} /** * Rolling 12-week activity trend: started vs completed bars + an * average-score line on a secondary axis. The backend always returns * exactly 12 buckets (oldest first), so we never have to deal with * variable-width axes. */
function WeeklyActivityChart({ data }: { data: RecruiterAnalyticsWeekly[] }) {
  const totals = data.reduce(
    (acc, week) => {
      acc.started += week.started;
      acc.completed += week.completed;
      return acc;
    },
    { started: 0, completed: 0 },
  );
  const series = data.map((week) => {
    const d = new Date(week.weekStart);
    return {
      label: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
      started: week.started,
      completed: week.completed,
      averageScore: week.averageScore,
    };
  });
  const hasAnyActivity = totals.started > 0 || totals.completed > 0;
  return (
    <Card className="border-border bg-card">
      {" "}
      <CardHeader>
        {" "}
        <CardTitle className="flex items-center justify-between gap-2 text-sm">
          {" "}
          <span className="flex items-center gap-2">
            {" "}
            <Activity className="h-4 w-4 text-primary" /> Activity — last 12
            weeks{" "}
            <InfoHint content="Weekly trend over the last 12 weeks: bars show interviews started versus completed, and the line tracks the average score each week." />{" "}
          </span>{" "}
          <span className="text-xs font-normal text-muted-foreground">
            {" "}
            {totals.started} started · {totals.completed} completed{" "}
          </span>{" "}
        </CardTitle>{" "}
      </CardHeader>{" "}
      <CardContent>
        {" "}
        {!hasAnyActivity ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {" "}
            No activity in the last 12 weeks yet.{" "}
          </p>
        ) : (
          <>
            {" "}
            <div className="h-56 w-full">
              {" "}
              <ResponsiveContainer width="100%" height="100%">
                {" "}
                <BarChart data={series}>
                  {" "}
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                  />{" "}
                  <XAxis
                    dataKey="label"
                    stroke="var(--muted-foreground)"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  />{" "}
                  <YAxis
                    allowDecimals={false}
                    stroke="var(--muted-foreground)"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  />{" "}
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                      color: "var(--card-foreground)",
                    }}
                    labelStyle={{ color: "var(--card-foreground)" }}
                    itemStyle={{ color: "var(--card-foreground)" }}
                  />{" "}
                  <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />{" "}
                  <Bar
                    dataKey="started"
                    name="Started"
                    fill="var(--primary)"
                    fillOpacity={0.45}
                    radius={[4, 4, 0, 0]}
                  />{" "}
                  <Bar
                    dataKey="completed"
                    name="Completed"
                    fill="var(--primary)"
                    radius={[4, 4, 0, 0]}
                  />{" "}
                </BarChart>{" "}
              </ResponsiveContainer>{" "}
            </div>{" "}
            <div className="mt-4 h-32 w-full">
              {" "}
              <ResponsiveContainer width="100%" height="100%">
                {" "}
                <LineChart data={series}>
                  {" "}
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                  />{" "}
                  <XAxis
                    dataKey="label"
                    stroke="var(--muted-foreground)"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  />{" "}
                  <YAxis
                    domain={[0, 100]}
                    stroke="var(--muted-foreground)"
                    tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  />{" "}
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: 8,
                      fontSize: 12,
                      color: "var(--card-foreground)",
                    }}
                    labelStyle={{ color: "var(--card-foreground)" }}
                    itemStyle={{ color: "var(--card-foreground)" }}
                  />{" "}
                  <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />{" "}
                  <Line
                    type="monotone"
                    dataKey="averageScore"
                    name="Avg score"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls
                  />{" "}
                </LineChart>{" "}
              </ResponsiveContainer>{" "}
            </div>{" "}
          </>
        )}{" "}
      </CardContent>{" "}
    </Card>
  );
}
function MetricTile({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-sm border border-border bg-background/40 p-4">
      {" "}
      <div className="flex items-center justify-between text-muted-foreground">
        {" "}
        <span className="text-xs font-medium">{label}</span> {icon}{" "}
      </div>{" "}
      <p className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
        {" "}
        {value}{" "}
      </p>{" "}
    </div>
  );
}
function formatPipelineStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
