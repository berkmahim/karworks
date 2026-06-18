import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchAdminOrgs } from "@/lib/api";
export default async function AdminOrganizationsPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const orgs = token ? await fetchAdminOrgs(token) : [];
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <section className="border-b border-border pb-7">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
          {" "}
          Tenant operations{" "}
        </p>{" "}
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {" "}
          Organizations{" "}
        </h1>{" "}
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          {" "}
          Inspect Clerk organization snapshots, seat usage, and recruiter job
          volume across tenants.{" "}
        </p>{" "}
      </section>{" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardContent className="p-0">
          {" "}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Organization</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Members</TableHead>
                <TableHead>Admins</TableHead>
                <TableHead>Jobs</TableHead>
                <TableHead>Seat limit</TableHead>
                <TableHead>Retention</TableHead>
                <TableHead className="text-right">Open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orgs.map((org) => (
                <TableRow key={org.clerkOrgId}>
                  <TableCell>
                    {" "}
                    <div className="flex items-center gap-3">
                      {" "}
                      <div className="flex h-9 w-9 items-center justify-center rounded-sm border border-border bg-muted/50 text-muted-foreground">
                        {" "}
                        <Building2 className="h-4 w-4" />{" "}
                      </div>{" "}
                      <span className="font-mono text-xs">
                        {org.clerkOrgId}
                      </span>{" "}
                    </div>{" "}
                  </TableCell>
                  <TableCell className="font-mono text-xs uppercase">
                    {org.status}
                  </TableCell>
                  <TableCell>{org.memberCount}</TableCell>
                  <TableCell>{org.orgAdminCount}</TableCell>
                  <TableCell>{org.jobPostingCount}</TableCell>
                  <TableCell>{org.seatLimit ?? "Unlimited"}</TableCell>
                  <TableCell>
                    {" "}
                    {org.retentionDays ? `${org.retentionDays} days` : "—"}{" "}
                  </TableCell>
                  <TableCell className="text-right">
                    {" "}
                    <Button variant="outline" size="sm" asChild>
                      <Link
                        href={`/admin/orgs/${encodeURIComponent(org.clerkOrgId)}`}
                      >
                        {" "}
                        View{" "}
                      </Link>
                    </Button>{" "}
                  </TableCell>
                </TableRow>
              ))}
              {orgs.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={8}
                    className="py-12 text-center text-muted-foreground"
                  >
                    {" "}
                    No organization snapshots are available yet.{" "}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>{" "}
        </CardContent>{" "}
      </Card>{" "}
    </div>
  );
}
