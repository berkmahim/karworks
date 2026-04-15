import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, TrendingUp, FileText } from "lucide-react";
import { StartInterviewButton } from "@/components/dashboard/start-interview-button";
import { ProfileBanner } from "@/components/dashboard/profile-banner";
import { fetchUserProfile } from "@/lib/api";

/**
 * CandidateDashboard — landing page for authenticated candidates.
 * Shows a welcome header, CTA to start an AI interview, and a
 * placeholder grid of past scorecard results.
 *
 * Profile completeness check: fetches the DB record server-side and shows
 * a non-intrusive banner if targetRole or techStack are missing.
 */
export default async function CandidateDashboardPage() {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const displayName = getDisplayName(user);
  const role = getUserRole(user);

  // Only check profile completeness for candidates
  let showProfileBanner = false;
  if (role === "CANDIDATE" && user) {
    const token = await getToken();
    if (token) {
      const profile = await fetchUserProfile(user.id, token);
      const hasTargetRole = !!profile?.targetRole;
      const hasTechStack = (profile?.techStack?.length ?? 0) > 0;
      showProfileBanner = !hasTargetRole || !hasTechStack;
    }
  }

  return (
    <div className="flex flex-col gap-10">
      {/* ── Profile completeness banner ── */}
      {showProfileBanner && <ProfileBanner />}

      {/* ── Header ── */}
      <section className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Candidate Dashboard
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            Welcome back, {displayName}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sharpen your skills with an AI-powered technical interview.
          </p>
        </div>

        {/* Primary CTA */}
        <StartInterviewButton />
      </section>

      {/* ── Stats row ── */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
          label="Interviews Completed"
          value="0"
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          label="Average Overall Score"
          value="—"
        />
        <StatCard
          icon={<Clock className="h-4 w-4 text-muted-foreground" />}
          label="Last Interview"
          value="Never"
        />
      </section>

      {/* ── Past scorecards ── */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Past Interviews
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <ScorecardSkeleton key={i} />
          ))}
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          No interviews yet — start your first one above.
        </p>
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

function ScorecardSkeleton() {
  return (
    <Card className="animate-pulse bg-card border-border">
      <CardHeader className="pb-3">
        <div className="h-4 w-32 rounded bg-muted" />
        <div className="mt-1 h-3 w-20 rounded bg-muted" />
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-5 w-10 rounded bg-muted" />
        </div>
        <div className="flex items-center justify-between">
          <div className="h-3 w-28 rounded bg-muted" />
          <div className="h-5 w-10 rounded bg-muted" />
        </div>
        <div className="flex items-center justify-between">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-5 w-10 rounded bg-muted" />
        </div>
      </CardContent>
    </Card>
  );
}
