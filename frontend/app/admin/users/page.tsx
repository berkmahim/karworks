import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EvidenceKpiStrip,
  SupportModeBanner,
} from "@/components/ui/evidence-layout";
import { Input } from "@/components/ui/input";
import { fetchAdminUsers, type PlatformUserRole } from "@/lib/api";
interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}
function firstParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}
export default async function AdminUsersPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const search = firstParam(params, "search") ?? "";
  const role = firstParam(params, "role") as PlatformUserRole | undefined;
  const page = Number(firstParam(params, "page") ?? "1");
  const { getToken } = await auth();
  const token = await getToken();
  const data = token
    ? await fetchAdminUsers(token, {
        search: search || undefined,
        role: role === "CANDIDATE" || role === "RECRUITER" ? role : undefined,
        page,
        pageSize: 25,
      })
    : { rows: [], total: 0, page: 1, pageSize: 25 };
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const reviewReady = data.rows.filter(
    (user) => user.interviewCount > 0,
  ).length;
  const inProgress = data.rows.filter(
    (user) => user.role === "CANDIDATE" && user.interviewCount === 0,
  ).length;
  const recruiters = data.rows.filter(
    (user) => user.role === "RECRUITER",
  ).length;
  const suspended = data.rows.filter(
    (user) => user.status === "SUSPENDED",
  ).length;
  return (
    <div className="flex flex-col gap-8">
      {" "}
      <section className="border-b border-border pb-8">
        {" "}
        <p className="text-[11px] font-medium uppercase text-muted-foreground">
          {" "}
          Core management{" "}
        </p>{" "}
        <h1 className="mt-3 max-w-4xl text-5xl font-semibold leading-none tracking-tight">
          {" "}
          User evidence, credits, and support context.{" "}
        </h1>{" "}
        <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground">
          {" "}
          Search platform users, inspect operational records, and perform
          auditable support actions without impersonating the account.{" "}
        </p>{" "}
      </section>{" "}
      <SupportModeBanner description="Operators can inspect user context and support state. Candidate-facing views remain read-only from this console unless a specific admin action is selected." />{" "}
      <EvidenceKpiStrip
        items={[
          {
            label: "Review-ready",
            value: reviewReady,
            detail:
              "Users in this result set with at least one interview record.",
          },
          {
            label: "In progress",
            value: inProgress,
            detail:
              "Candidate accounts with no completed interview evidence yet.",
          },
          {
            label: "Suspended",
            value: suspended,
            detail: "Accounts paused by platform administrators.",
          },
          {
            label: "Recruiter seats",
            value: recruiters,
            detail: "Recruiter accounts returned by the current filter.",
          },
        ]}
      />{" "}
      <form className="grid gap-3 border-y border-border bg-background p-4 sm:grid-cols-[1fr_180px_auto]">
        {" "}
        <div className="relative flex-1">
          {" "}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />{" "}
          <Input
            name="search"
            defaultValue={search}
            placeholder="Search by email or Clerk user id"
            className="h-11 rounded-none border-border bg-background pl-9"
          />{" "}
        </div>{" "}
        <select
          name="role"
          defaultValue={role ?? ""}
          className="h-11 border border-input bg-background px-3 text-sm text-foreground"
        >
          {" "}
          <option value="">All roles</option>{" "}
          <option value="CANDIDATE">Candidates</option>{" "}
          <option value="RECRUITER">Recruiters</option>{" "}
        </select>{" "}
        <Button type="submit" className="h-11">
          {" "}
          Search
        </Button>{" "}
      </form>{" "}
      <section className="overflow-x-auto border-y border-border">
        {" "}
        <table className="w-full min-w-[920px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] font-medium uppercase text-muted-foreground">
              <th className="px-5 py-3">User</th>
              <th className="px-5 py-3">Role</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3">Credits</th>
              <th className="px-5 py-3">Interviews</th>
              <th className="px-5 py-3">Jobs</th>
              <th className="px-5 py-3">Created</th>
              <th className="px-5 py-3 text-right">Open</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((user) => (
              <tr key={user.id} className="border-b border-border">
                <td className="px-5 py-4">
                  {" "}
                  <p className="font-medium text-foreground">
                    {user.email}
                  </p>{" "}
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    {" "}
                    {user.id}{" "}
                  </p>{" "}
                </td>
                <td className="px-5 py-4 font-mono text-xs uppercase">
                  {" "}
                  {user.role}{" "}
                </td>
                <td className="px-5 py-4 font-mono text-xs uppercase">
                  {" "}
                  {user.status}{" "}
                </td>
                <td className="px-5 py-4 tabular-nums">
                  {" "}
                  {user.creditBalance}{" "}
                </td>
                <td className="px-5 py-4 tabular-nums">
                  {" "}
                  {user.interviewCount}{" "}
                </td>
                <td className="px-5 py-4 tabular-nums">
                  {" "}
                  {user.jobPostingCount}{" "}
                </td>
                <td className="px-5 py-4 text-muted-foreground">
                  {" "}
                  {new Date(user.createdAt).toLocaleDateString("en-US")}{" "}
                </td>
                <td className="px-5 py-4 text-right">
                  {" "}
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/admin/users/${encodeURIComponent(user.id)}`}>
                      {" "}
                      View record{" "}
                    </Link>
                  </Button>{" "}
                </td>
              </tr>
            ))}
            {data.rows.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-5 py-12 text-center text-muted-foreground"
                >
                  {" "}
                  No users matched this search.{" "}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>{" "}
      </section>{" "}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {" "}
        <span>
          {" "}
          Page {data.page} of {totalPages} · {data.total} users{" "}
        </span>{" "}
        <div className="flex gap-2">
          {" "}
          <Button variant="outline" size="sm" disabled={data.page <= 1} asChild>
            <Link
              href={`/admin/users?search=${encodeURIComponent(search)}&role=${role ?? ""}&page=${data.page - 1}`}
            >
              {" "}
              Previous{" "}
            </Link>
          </Button>{" "}
          <Button
            variant="outline"
            size="sm"
            disabled={data.page >= totalPages}
            asChild
          >
            <Link
              href={`/admin/users?search=${encodeURIComponent(search)}&role=${role ?? ""}&page=${data.page + 1}`}
            >
              {" "}
              Next{" "}
            </Link>
          </Button>{" "}
        </div>{" "}
      </div>{" "}
    </div>
  );
}
