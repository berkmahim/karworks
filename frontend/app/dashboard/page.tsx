import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Clock,
  TrendingUp,
  FileText,
  UserCog,
  FileCheck2,
  FileWarning,
} from "lucide-react";
import { StartInterviewButton } from "@/components/dashboard/start-interview-button";
import { ProfileBanner } from "@/components/dashboard/profile-banner";
import { PastInterviews } from "@/components/dashboard/past-interviews";
import { fetchUserProfile, fetchInterviews, type InterviewListItem } from "@/lib/api";

/**
 * CandidateDashboard — landing page for authenticated candidates.
 * Shows a welcome header, the Start-AI-Interview CTA, rolling stats derived
 * from past sessions, and a real list of past interviews with links back to
 * their scorecards.
 */
export default async function CandidateDashboardPage() {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const displayName = getDisplayName(user);
  const role = getUserRole(user);

  const isCandidate = role === "CANDIDATE" && !!user;

  const token = isCandidate ? await getToken() : null;
  const [profile, interviews] = await Promise.all([
    token && user ? fetchUserProfile(user.id, token) : Promise.resolve(null),
    token ? fetchInterviews(token) : Promise.resolve<InterviewListItem[]>([]),
  ]);

  const hasTargetRole = !!profile?.targetRole;
  const hasTechStack = (profile?.techStack?.length ?? 0) > 0;
  const showProfileBanner = isCandidate && (!hasTargetRole || !hasTechStack);

  const evaluated = interviews.filter((i) => i.hasEvaluation);
  const completedCount = evaluated.length;
  const averageScore =
    completedCount > 0
      ? Math.round(
          evaluated.reduce((sum, i) => sum + (i.overallScore ?? 0), 0) /
            completedCount,
        )
      : null;
  const lastInterview = interviews[0] ?? null;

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

      {/* ── Quick links row (profile + CV status) ── */}
      {isCandidate && (
        <section className="grid gap-3 sm:grid-cols-2">
          <QuickLink
            href="/profile/setup"
            icon={<UserCog className="h-4 w-4" />}
            title={hasTargetRole && hasTechStack ? "Edit your profile" : "Complete your profile"}
            description={
              hasTargetRole && hasTechStack
                ? "Keep your target role, tech stack and experience fresh so questions stay relevant."
                : "Tell us your target role and tech stack so the AI can tailor your interview."
            }
          />
          <QuickLink
            href="/profile/setup"
            icon={
              profile?.hasResume ? (
                <FileCheck2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <FileWarning className="h-4 w-4 text-amber-400" />
              )
            }
            title={profile?.hasResume ? "Resume on file" : "Upload your resume"}
            description={
              profile?.hasResume
                ? "Your CV will be cross-referenced against every interview transcript."
                : "Upload a PDF CV — it unlocks the CV-vs-interview gap analysis."
            }
          />
        </section>
      )}

      {/* ── Stats row ── */}
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<FileText className="h-4 w-4 text-muted-foreground" />}
          label="Interviews Completed"
          value={String(completedCount)}
        />
        <StatCard
          icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
          label="Average Overall Score"
          value={averageScore != null ? `${averageScore}` : "—"}
        />
        <StatCard
          icon={<Clock className="h-4 w-4 text-muted-foreground" />}
          label="Last Interview"
          value={
            lastInterview
              ? new Date(lastInterview.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "Never"
          }
        />
      </section>

      {/* ── Past scorecards ── */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Past Interviews
        </h2>
        <PastInterviews interviews={interviews} />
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

function QuickLink({
  href,
  icon,
  title,
  description,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
    >
      <div className="mt-0.5 rounded-md border border-border bg-muted/40 p-2 text-foreground">
        {icon}
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
          {title}
        </span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </div>
    </Link>
  );
}
