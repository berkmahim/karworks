import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { EnterpriseWorkflowPanel } from "@/components/admin/enterprise-workflow-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchAdminMe, fetchEnterpriseAccount } from "@/lib/api";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminEnterpriseDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) notFound();
  const [admin, account] = await Promise.all([
    fetchAdminMe(token),
    fetchEnterpriseAccount(token, id),
  ]);
  if (!admin || !account) notFound();

  return (
    <div className="flex flex-col gap-7">
      <section className="border-b border-border pb-7">
        <Button variant="ghost" size="sm" asChild className="mb-4 px-0">
          <Link href="/admin/enterprise">
            <ArrowLeft className="h-4 w-4" />
            Enterprise accounts
          </Link>
        </Button>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-red-600 dark:text-red-300">
              Enterprise workflow
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {account.companyName}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Manual onboarding, approvals, account configuration, and support
              handoff for this enterprise customer.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{account.status}</Badge>
            <Badge variant={account.clerkOrgId ? "default" : "outline"}>
              {account.clerkOrgId ?? "Unlinked"}
            </Badge>
          </div>
        </div>
      </section>
      <EnterpriseWorkflowPanel account={account} currentAdmin={admin} />
    </div>
  );
}
