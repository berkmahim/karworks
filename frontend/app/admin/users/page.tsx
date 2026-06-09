import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

  return (
    <div className="flex flex-col gap-7">
      <section className="border-b border-border pb-7">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          Core management
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Users</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Search candidates and recruiters, inspect support context, and open
          credit or role controls.
        </p>
      </section>

      <form className="flex flex-col gap-3 rounded-xl border border-border bg-card/85 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={search}
            placeholder="Search by email or Clerk user id"
            className="pl-9"
          />
        </div>
        <select
          name="role"
          defaultValue={role ?? ""}
          className="h-9 rounded-lg border border-input bg-background/70 px-2.5 text-sm text-foreground"
        >
          <option value="">All roles</option>
          <option value="CANDIDATE">Candidates</option>
          <option value="RECRUITER">Recruiters</option>
        </select>
        <Button type="submit">Search</Button>
      </form>

      <Card className="border-border bg-card/85">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>Interviews</TableHead>
                <TableHead>Jobs</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground">
                        <UserRound className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-medium">{user.email}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {user.id}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>{user.role}</TableCell>
                  <TableCell>{user.creditBalance}</TableCell>
                  <TableCell>{user.interviewCount}</TableCell>
                  <TableCell>{user.jobPostingCount}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(user.createdAt).toLocaleDateString("en-US")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/admin/users/${encodeURIComponent(user.id)}`}>
                        View
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {data.rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-12 text-center text-muted-foreground"
                  >
                    No users matched this search.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Page {data.page} of {totalPages} · {data.total} users
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={data.page <= 1} asChild>
            <Link
              href={`/admin/users?search=${encodeURIComponent(search)}&role=${role ?? ""}&page=${data.page - 1}`}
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
              href={`/admin/users?search=${encodeURIComponent(search)}&role=${role ?? ""}&page=${data.page + 1}`}
            >
              Next
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
