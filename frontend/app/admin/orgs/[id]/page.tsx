import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2 } from "lucide-react";
import { AdminOrgSettingsForm } from "@/components/admin/admin-org-settings-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchAdminMe, fetchAdminOrg } from "@/lib/api";
interface PageProps {
  params: Promise<{ id: string }>;
}
export default async function AdminOrgDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, org] = token
    ? await Promise.all([fetchAdminMe(token), fetchAdminOrg(token, id)])
    : [null, null];
  if (!currentAdmin || !org) notFound();
  return (
    <div className="flex flex-col gap-7">
      {" "}
      <div>
        {" "}
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/orgs">
            {" "}
            <ArrowLeft className="h-4 w-4" /> Back to organizations{" "}
          </Link>
        </Button>{" "}
      </div>{" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="flex items-center gap-2">
            {" "}
            <Building2 className="h-5 w-5 text-red-600 dark:text-red-300" />{" "}
            <span className="font-mono text-base">{org.clerkOrgId}</span>{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {" "}
          <Stat label="Status" value={org.status} />{" "}
          <Stat label="Members" value={String(org.memberCount)} />{" "}
          <Stat label="Org admins" value={String(org.orgAdminCount)} />{" "}
          <Stat label="Jobs" value={String(org.jobPostingCount)} />{" "}
          <Stat
            label="Seat limit"
            value={String(org.seatLimit ?? "Unlimited")}
          />{" "}
          <Stat
            label="Retention"
            value={org.retentionDays ? `${org.retentionDays} days` : "—"}
          />{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="text-base">
            Platform-managed settings
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          <AdminOrgSettingsForm org={org} currentAdmin={currentAdmin} />{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="border-border bg-card/85">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="text-base">Members</CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="p-0">
          {" "}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Org role</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {org.members.map((member) => (
                <TableRow key={member.clerkUserId}>
                  <TableCell className="font-mono text-xs">
                    {" "}
                    {member.clerkUserId}{" "}
                  </TableCell>
                  <TableCell>{member.email ?? "—"}</TableCell>
                  <TableCell>{member.role}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {" "}
                    {new Date(member.updatedAt).toLocaleDateString(
                      "en-US",
                    )}{" "}
                  </TableCell>
                </TableRow>
              ))}
              {org.members.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-8 text-center text-muted-foreground"
                  >
                    {" "}
                    No membership snapshots for this organization.{" "}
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
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-sm border border-border bg-muted/35 p-3">
      {" "}
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {" "}
        {label}{" "}
      </p>{" "}
      <p className="mt-1 text-lg font-semibold">{value}</p>{" "}
    </div>
  );
}
