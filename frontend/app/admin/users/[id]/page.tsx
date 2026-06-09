import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { ArrowLeft, CreditCard, FileText, UserRound } from "lucide-react";
import { AdminUserActions } from "@/components/admin/admin-user-actions";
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
import { fetchAdminMe, fetchAdminUser } from "@/lib/api";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminUserDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  const [currentAdmin, user] = token
    ? await Promise.all([fetchAdminMe(token), fetchAdminUser(token, id)])
    : [null, null];
  if (!currentAdmin || !user) notFound();

  return (
    <div className="flex flex-col gap-7">
      <div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/admin/users">
            <ArrowLeft className="h-4 w-4" />
            Back to users
          </Link>
        </Button>
      </div>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-5 w-5 text-red-600 dark:text-red-300" />
              {user.email}
            </CardTitle>
            <p className="font-mono text-xs text-muted-foreground">{user.id}</p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Role" value={user.role} />
            <Stat label="Credits" value={String(user.creditBalance)} />
            <Stat label="Interviews" value={String(user.interviewCount)} />
            <Stat label="Jobs" value={String(user.jobPostingCount)} />
          </CardContent>
        </Card>

        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="text-base">Operator actions</CardTitle>
          </CardHeader>
          <CardContent>
            <AdminUserActions user={user} currentAdmin={currentAdmin} />
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4" />
              Candidate profile signals
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Detail label="Target role" value={user.targetRole} />
            <Detail label="Experience" value={user.experienceLevel} />
            <Detail
              label="Tech stack"
              value={user.techStack.length ? user.techStack.join(", ") : null}
            />
            <Detail label="GitHub" value={user.githubUrl} />
            <Detail label="Resume" value={user.resumeUrl} />
          </CardContent>
        </Card>

        <Card className="border-border bg-card/85">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4" />
              Recent credit ledger
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Amount</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {user.recentCreditTransactions.map((txn) => (
                  <TableRow key={txn.id}>
                    <TableCell>{txn.amount}</TableCell>
                    <TableCell>{txn.reason}</TableCell>
                    <TableCell>{txn.balanceAfter}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(txn.createdAt).toLocaleDateString("en-US")}
                    </TableCell>
                  </TableRow>
                ))}
                {user.recentCreditTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-8 text-center text-muted-foreground"
                    >
                      No credit transactions yet.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/35 p-3">
      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border pb-2 last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="max-w-[70%] text-right">{value || "—"}</span>
    </div>
  );
}
