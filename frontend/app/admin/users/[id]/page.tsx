import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminUserActions } from "@/components/admin/admin-user-actions";
import { Button } from "@/components/ui/button";
import {
  EvidenceKpiStrip,
  HairlinePanel,
  RubricMatrix,
  SupportModeBanner,
} from "@/components/ui/evidence-layout";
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
    <div className="flex flex-col gap-8">
      {" "}
      <div>
        {" "}
        <Button variant="ghost" size="sm" className="px-0" asChild>
          <Link href="/admin/users">
            {" "}
            <ArrowLeft className="h-4 w-4" /> Back to users{" "}
          </Link>
        </Button>{" "}
      </div>{" "}
      <section className="border-b border-border pb-8">
        {" "}
        <p className="text-[11px] font-medium uppercase text-muted-foreground">
          {" "}
          User record{" "}
        </p>{" "}
        <h1 className="mt-3 max-w-5xl text-5xl font-semibold leading-none tracking-tight">
          {" "}
          {user.email}{" "}
        </h1>{" "}
        <p className="mt-4 break-all font-mono text-xs text-muted-foreground">
          {" "}
          {user.id}{" "}
        </p>{" "}
      </section>{" "}
      <SupportModeBanner description="This support view shows evidence and ledger data without entering the candidate workspace. Mutating actions remain explicit and audited." />{" "}
      <EvidenceKpiStrip
        items={[
          { label: "Role", value: user.role, detail: "Current platform role." },
          {
            label: "Credits",
            value: user.creditBalance,
            detail: "Cached balance backed by the append-only credit ledger.",
          },
          {
            label: "Interviews",
            value: user.interviewCount,
            detail: "Interview records tied to this platform user.",
          },
          {
            label: "Jobs",
            value: user.jobPostingCount,
            detail: "Recruiter job postings created by this account.",
          },
        ]}
      />{" "}
      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        {" "}
        <HairlinePanel title="Candidate profile evidence">
          {" "}
          <RubricMatrix
            rows={[
              {
                criterion: "Target role",
                evidence: user.targetRole || "No target role saved.",
                score: "Profile",
                action: "No override",
              },
              {
                criterion: "Experience",
                evidence: user.experienceLevel || "No experience level saved.",
                score: "Profile",
                action: "No override",
              },
              {
                criterion: "Tech stack",
                evidence: user.techStack.length
                  ? user.techStack.join(", ")
                  : "No stack saved.",
                score: `${user.techStack.length} tags`,
                action: "No override",
              },
              {
                criterion: "Resume link",
                evidence: user.resumeUrl || "No resume URL saved.",
                score: user.resumeUrl ? "Present" : "Missing",
                action: "No override",
              },
              {
                criterion: "GitHub link",
                evidence: user.githubUrl || "No GitHub URL saved.",
                score: user.githubUrl ? "Present" : "Missing",
                action: "No override",
              },
            ]}
          />{" "}
        </HairlinePanel>{" "}
        <HairlinePanel title="Operator actions">
          {" "}
          <div className="p-5">
            {" "}
            <AdminUserActions user={user} currentAdmin={currentAdmin} />{" "}
          </div>{" "}
        </HairlinePanel>{" "}
      </section>{" "}
      <HairlinePanel title="Recent credit ledger">
        {" "}
        <div className="overflow-x-auto">
          {" "}
          <table className="w-full min-w-[720px] border-collapse text-sm">
            
            <thead>
              
              <tr className="border-b border-border text-left text-[11px] font-medium uppercase text-muted-foreground">
                
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Reason</th>
                <th className="px-5 py-3">Balance</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody>
              
              {user.recentCreditTransactions.map((txn) => (
                <tr key={txn.id} className="border-b border-border">
                  
                  <td className="px-5 py-4 font-mono tabular-nums">
                    {" "}
                    {txn.amount}{" "}
                  </td>
                  <td className="px-5 py-4">{txn.reason}</td>
                  <td className="px-5 py-4 font-mono tabular-nums">
                    {" "}
                    {txn.balanceAfter}{" "}
                  </td>
                  <td className="px-5 py-4 text-muted-foreground">
                    {" "}
                    {new Date(txn.createdAt).toLocaleDateString("en-US")}{" "}
                  </td>
                </tr>
              ))}
              {user.recentCreditTransactions.length === 0 ? (
                <tr>
                  
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-muted-foreground"
                  >
                    {" "}
                    No credit transactions yet.{" "}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>{" "}
        </div>{" "}
      </HairlinePanel>{" "}
    </div>
  );
}
