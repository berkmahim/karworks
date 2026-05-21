import { currentUser } from "@clerk/nextjs/server";
import { getDisplayName } from "@/lib/user";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DataPanel,
  DataPanelHeader,
  DataPanelTitle,
} from "@/components/ui/data-display";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PlusCircle, Users, Star, Briefcase } from "lucide-react";

/**
 * RecruiterDashboard — landing page for authenticated recruiters/companies.
 * Shows aggregate stats, a CTA to create a job posting, and a placeholder
 * data table of candidates who have completed interviews.
 */
export default async function RecruiterDashboardPage() {
  const user = await currentUser();
  const displayName = getDisplayName(user);

  return (
    <div className="flex flex-col gap-10">
      {/* ── Header ── */}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Recruiter Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            Talent Pool, {displayName}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Browse AI-vetted candidates or create a new job posting.
          </p>
        </div>

        {/* Primary CTA */}
        <Button
          size="lg"
          className="gap-2 self-start sm:self-auto"
          disabled
          title="Coming in Phase 4"
        >
          <PlusCircle className="h-4 w-4" />
          Create Job Posting
        </Button>
      </section>

      {/* ── Stats row ── */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Briefcase className="h-4 w-4 text-muted-foreground" />}
          label="Active Job Postings"
          value="0"
        />
        <StatCard
          icon={<Users className="h-4 w-4 text-muted-foreground" />}
          label="Candidates in Pool"
          value="0"
        />
        <StatCard
          icon={<Star className="h-4 w-4 text-muted-foreground" />}
          label="Avg. Candidate Score"
          value="—"
        />
      </section>

      {/* ── Candidate table ── */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Interviewed Candidates
        </h2>

        <DataPanel>
          <DataPanelHeader>
            <DataPanelTitle
              eyebrow="Talent"
              title="Interviewed candidates"
              description="Reusable table surface for candidate evaluation data."
            />
          </DataPanelHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Candidate</TableHead>
                <TableHead>Role Applied</TableHead>
                <TableHead>Technical</TableHead>
                <TableHead>Communication</TableHead>
                <TableHead>Overall</TableHead>
                <TableHead>Date</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRowSkeleton key={i} />
              ))}
            </TableBody>
          </Table>

          <div className="border-t border-white/10 px-4 py-6 text-center">
            <p className="text-sm text-muted-foreground">
              No candidates yet — create a job posting to start receiving AI interviews.
            </p>
          </div>
        </DataPanel>
      </section>
    </div>
  );
}

/* ── Sub-components ── */

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {label}
        </CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight text-foreground">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function TableRowSkeleton() {
  return (
    <TableRow className="animate-pulse hover:bg-transparent">
      {Array.from({ length: 7 }).map((_, i) => (
        <TableCell key={i}>
          <div className="h-3 w-full max-w-[80px] rounded bg-muted" />
        </TableCell>
      ))}
    </TableRow>
  );
}
