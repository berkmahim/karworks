import { auth, currentUser } from "@clerk/nextjs/server";
import { getDisplayName, getUserRole } from "@/lib/user";
import { DashboardContent } from "@/components/dashboard/dashboard-content";
import {
  fetchUserProfile,
  fetchInterviews,
  fetchGlobalReport,
  fetchBenchmarks,
  type InterviewListItem,
} from "@/lib/api";

/**
 * Candidate dashboard — the workspace home for signed-in candidates.
 *
 * The server side handles auth, data fetching, and derived metrics; the
 * presentation (animations, charts, count-up KPIs) is delegated to the
 * `DashboardContent` client component.
 */
export default async function CandidateDashboardPage() {
  const [user, { getToken }] = await Promise.all([currentUser(), auth()]);
  const displayName = getDisplayName(user);
  const role = getUserRole(user);
  const isCandidate = role === "CANDIDATE" && !!user;
  const token = isCandidate ? await getToken() : null;
  const [profile, interviews, globalReport, benchmarks] = await Promise.all([
    token && user ? fetchUserProfile(user.id, token) : Promise.resolve(null),
    token ? fetchInterviews(token) : Promise.resolve<InterviewListItem[]>([]),
    token ? fetchGlobalReport(token) : Promise.resolve(null),
    token ? fetchBenchmarks(token) : Promise.resolve(null),
  ]);

  const hasTargetRole = !!profile?.targetRole;
  const hasTechStack = (profile?.techStack?.length ?? 0) > 0;
  const showProfileBanner = isCandidate && (!hasTargetRole || !hasTechStack);

  const scored = interviews.filter(
    (i) => i.hasEvaluation && i.overallScore != null,
  );
  const nextUnfinished = interviews.find(
    (i) =>
      !i.hasEvaluation &&
      (i.status === "PENDING" || i.status === "IN_PROGRESS"),
  );
  const completedCount = scored.length;
  const averageScore =
    completedCount > 0
      ? Math.round(
          scored.reduce((sum, i) => sum + (i.overallScore as number), 0) /
            completedCount,
        )
      : null;
  const hasResume = !!profile?.hasResume;
  const cvStrength = globalReport?.averageCvScore ?? null;
  const profileCompletion =
    [hasTargetRole, hasTechStack, hasResume].filter(Boolean).length * 33 +
    (hasTargetRole && hasTechStack && hasResume ? 1 : 0);
  const latestScore = scored[0]?.overallScore ?? null;
  const latestInterview = interviews[0] ?? null;
  const benchmark = benchmarks?.metrics[0] ?? null;
  const technicalIdentity = globalReport?.technicalIdentity ?? null;

  return (
    <DashboardContent
      displayName={displayName}
      interviews={interviews}
      completedCount={completedCount}
      averageScore={averageScore}
      benchmark={
        benchmark
          ? {
              percentile: benchmark.percentile,
              cohortSize: benchmark.cohortSize,
            }
          : null
      }
      cvStrength={cvStrength}
      hasResume={hasResume}
      profileCompletion={profileCompletion}
      hasTargetRole={hasTargetRole}
      hasTechStack={hasTechStack}
      latestScore={latestScore}
      latestInterview={latestInterview}
      nextUnfinished={nextUnfinished ?? null}
      showProfileBanner={showProfileBanner}
      technicalIdentity={technicalIdentity}
    />
  );
}