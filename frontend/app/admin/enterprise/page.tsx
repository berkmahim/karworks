import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { BriefcaseBusiness, Search } from "lucide-react";
import { EnterpriseCreateForm } from "@/components/admin/enterprise-create-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  fetchAdminMe,
  fetchEnterpriseAccounts,
  type EnterpriseAccountStatus,
} from "@/lib/api";

interface PageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

const STATUSES: EnterpriseAccountStatus[] = [
  "LEAD",
  "QUALIFIED",
  "PROPOSAL",
  "CONTRACTING",
  "ONBOARDING",
  "ACTIVE",
  "PAUSED",
  "CLOSED_LOST",
  "CHURNED",
];

function firstParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

function validStatus(
  value: string | undefined,
): EnterpriseAccountStatus | undefined {
  return STATUSES.find((status) => status === value);
}

export default async function AdminEnterprisePage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const search = firstParam(params, "search") ?? "";
  const status = validStatus(firstParam(params, "status"));
  const page = Number(firstParam(params, "page") ?? "1");
  const { getToken } = await auth();
  const token = await getToken();
  const [admin, data] = token
    ? await Promise.all([
        fetchAdminMe(token),
        fetchEnterpriseAccounts(token, {
          search: search || undefined,
          status,
          page,
          pageSize: 25,
        }),
      ])
    : [null, { rows: [], total: 0, page: 1, pageSize: 25 }];
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-7">
        <section className="border-b border-border pb-7">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
            Enterprise operations
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Sales, onboarding, approvals, and configuration.
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Manage enterprise accounts before and after Clerk organization
            linkage, with role-specific handoff from sales to operations.
          </p>
        </section>
        <form className="grid gap-3 border-y border-border bg-background p-4 sm:grid-cols-[1fr_220px_auto]">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              name="search"
              defaultValue={search}
              placeholder="Search company, contact, or org"
              className="h-11 rounded-none border-border bg-background pl-9"
            />
          </div>
          <select
            name="status"
            defaultValue={status ?? ""}
            className="h-11 border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="">All lifecycle stages</option>
            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <Button type="submit" className="h-11">
            Search
          </Button>
        </form>
        <Card className="border-border bg-card/85">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] font-medium uppercase text-muted-foreground">
                    <th className="px-5 py-3">Account</th>
                    <th className="px-5 py-3">Lifecycle</th>
                    <th className="px-5 py-3">Contact</th>
                    <th className="px-5 py-3">Org</th>
                    <th className="px-5 py-3">Owner</th>
                    <th className="px-5 py-3 text-right">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((account) => (
                    <tr key={account.id} className="border-b border-border">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-muted/50 text-muted-foreground">
                            <BriefcaseBusiness className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium">{account.companyName}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {account.id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant="secondary">{account.status}</Badge>
                      </td>
                      <td className="px-5 py-4">
                        <p>{account.primaryContactName ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {account.primaryContactEmail ?? "No email"}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs">
                        {account.clerkOrgId ?? "Unlinked"}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs">
                        {account.ownerAdminId ?? "—"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link
                            href={`/admin/enterprise/${encodeURIComponent(account.id)}`}
                          >
                            View workflow
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {data.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-muted-foreground"
                      >
                        No enterprise accounts matched this search.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {data.page} of {totalPages} · {data.total} accounts
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={data.page <= 1}
              asChild
            >
              <Link
                href={`/admin/enterprise?search=${encodeURIComponent(search)}&status=${status ?? ""}&page=${data.page - 1}`}
              >
                Previous
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={data.page >= totalPages}
              asChild
            >
              <Link
                href={`/admin/enterprise?search=${encodeURIComponent(search)}&status=${status ?? ""}&page=${data.page + 1}`}
              >
                Next
              </Link>
            </Button>
          </div>
        </div>
      </div>
      {admin ? <EnterpriseCreateForm admin={admin} /> : null}
    </div>
  );
}
