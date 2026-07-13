"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion, useInView } from "framer-motion";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Mic,
  Award,
  TrendingUp,
  TrendingDown,
  Activity,
  Play,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Target,
  BriefcaseBusiness,
  Layers,
  UserCog,
  Flame,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  INTERVIEW_CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  SPECIALIZATION_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  type InterviewListItem,
} from "@/lib/api";
import { DailyChallengeCard } from "@/components/dashboard/daily-challenge-card";
import { DeleteInterviewButton } from "@/components/dashboard/delete-interview-button";

/**
 * Client-side dashboard content rendered by the server page.
 * Handles framer-motion entrance animations, count-up KPIs, and the
 * recharts performance chart — everything that needs browser APIs.
 */

const ACCENT = "oklch(0.62 0.19 264)";

interface DashboardContentProps {
  displayName: string;
  interviews: InterviewListItem[];
  completedCount: number;
  averageScore: number | null;
  benchmark: { percentile: number; cohortSize: number } | null;
  cvStrength: number | null;
  hasResume: boolean;
  profileCompletion: number;
  hasTargetRole: boolean;
  hasTechStack: boolean;
  latestScore: number | null;
  latestInterview: InterviewListItem | null;
  nextUnfinished: InterviewListItem | null;
  showProfileBanner: boolean;
  technicalIdentity: string | null;
}

export function DashboardContent(props: DashboardContentProps) {
  return (
    <div
      className="flex flex-col gap-6"
      style={{ ["--kw-accent" as string]: ACCENT }}
    >
      {props.showProfileBanner && <ProfileBanner />}
      <WelcomeHeader
        displayName={props.displayName}
        profileCompletion={props.profileCompletion}
        latestInterview={props.latestInterview}
        latestScore={props.latestScore}
      />
      {props.nextUnfinished && (
        <ResumeBanner interview={props.nextUnfinished} />
      )}
      <KpiRow
        completedCount={props.completedCount}
        totalSessions={props.interviews.length}
        averageScore={props.averageScore}
        benchmark={props.benchmark}
        cvStrength={props.cvStrength}
        hasResume={props.hasResume}
      />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <PerformanceSection interviews={props.interviews} />
        <ActionSection
          hasResume={props.hasResume}
          technicalIdentity={props.technicalIdentity}
        />
      </div>
      <RecentInterviewsSection interviews={props.interviews} />
      <ReadinessSection
        hasTargetRole={props.hasTargetRole}
        hasTechStack={props.hasTechStack}
        hasResume={props.hasResume}
        profileCompletion={props.profileCompletion}
      />
    </div>
  );
}

/* ── Profile banner ─────────────────────────────────────────────────────── */

function ProfileBanner() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex items-center justify-between gap-4 rounded-xl border border-warning/30 bg-warning/5 px-4 py-3"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/10">
          <AlertCircle className="h-4 w-4 text-warning" />
        </div>
        <p className="text-sm text-foreground/80">
          <span className="font-medium text-warning">Your profile is incomplete.</span>{" "}
          Add your target role and skills so the AI can tailor interview questions for you.
        </p>
      </div>
      <Button
        asChild
        size="sm"
        variant="outline"
        className="flex-shrink-0 border-warning/30 bg-warning/10 text-warning hover:bg-warning/20"
      >
        <Link href="/profile/setup">Complete Profile</Link>
      </Button>
    </motion.div>
  );
}

/* ── Welcome header ─────────────────────────────────────────────────────── */

function WelcomeHeader({
  displayName,
  profileCompletion,
  latestInterview,
  latestScore,
}: {
  displayName: string;
  profileCompletion: number;
  latestInterview: InterviewListItem | null;
  latestScore: number | null;
}) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
    >
      <div
        className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{ background: `linear-gradient(135deg, ${ACCENT}, oklch(0.58 0.16 296))` }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">{today}</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Welcome back, <span className="kw-gradient-text">{displayName}</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Your workspace is organized around the next highest-signal action:
            profile quality, current interview state, and career evidence from
            completed evaluations.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg" className="gap-2 rounded-lg">
              <Link href="/start">
                <Play className="h-4 w-4" />
                Start interview
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="gap-2 rounded-lg">
              <Link href="/growth">
                <Target className="h-4 w-4" />
                View growth
              </Link>
            </Button>
          </div>
        </div>
        <div className="grid min-w-[260px] gap-3 rounded-xl border border-border bg-muted/30 p-4">
          <StatusRow
            icon={<UserCog className="h-4 w-4" />}
            label="Profile readiness"
            value={`${profileCompletion}%`}
            active={profileCompletion === 100}
          />
          <StatusRow
            icon={<Mic className="h-4 w-4" />}
            label="Latest session"
            value={
              latestInterview
                ? new Date(latestInterview.createdAt).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric" },
                  )
                : "Not started"
            }
            active={!!latestInterview}
          />
          <StatusRow
            icon={<Award className="h-4 w-4" />}
            label="Latest score"
            value={latestScore != null ? `${latestScore}/100` : "Pending"}
            active={latestScore != null}
          />
        </div>
      </div>
    </motion.div>
  );
}

function StatusRow({
  icon,
  label,
  value,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className={active ? "text-primary" : "text-muted-foreground"}>
          {icon}
        </span>
        {label}
      </div>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

/* ── Resume banner ──────────────────────────────────────────────────────── */

function ResumeBanner({ interview }: { interview: InterviewListItem }) {
  const href = resumeInterviewHref(interview);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
    >
      <Card className="overflow-hidden border-primary/30 bg-primary/5 rounded-xl">
        <CardContent className="grid gap-4 p-5 md:grid-cols-[auto_1fr_auto] md:items-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Play className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-medium text-foreground">
              Resume your{" "}
              {interview.category
                ? INTERVIEW_CATEGORY_LABELS[interview.category]
                : ""}{" "}
              interview
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Started{" "}
                {new Date(interview.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })}
              </span>
              <span>Pick up where you left off.</span>
            </div>
          </div>
          <Button asChild size="sm" className="gap-1.5 rounded-lg">
            <Link href={href}>
              Resume <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function resumeInterviewHref(interview: InterviewListItem): string {
  if (interview.category === "LIVE_CODING")
    return `/interview/${interview.id}/coding`;
  if (interview.category === "AI_USAGE")
    return `/interview/${interview.id}/ai-usage`;
  return `/interview/${interview.id}`;
}

/* ── KPI row ────────────────────────────────────────────────────────────── */

function KpiRow({
  completedCount,
  totalSessions,
  averageScore,
  benchmark,
  cvStrength,
  hasResume,
}: {
  completedCount: number;
  totalSessions: number;
  averageScore: number | null;
  benchmark: { percentile: number; cohortSize: number } | null;
  cvStrength: number | null;
  hasResume: boolean;
}) {
  const kpis = [
    {
      icon: Mic,
      label: "Completed",
      value: completedCount,
      sub:
        completedCount > 0
          ? `${totalSessions} total sessions`
          : "Start your first",
    },
    {
      icon: Award,
      label: "Average score",
      value: averageScore,
      sub: averageScore != null ? "out of 100" : "No evaluations yet",
    },
    {
      icon: TrendingUp,
      label: "Benchmark",
      value: benchmark ? benchmark.percentile : null,
      suffix: "%",
      sub:
        benchmark
          ? `Percentile in ${benchmark.cohortSize} peers`
          : "Complete an interview to compare",
    },
    {
      icon: FileText,
      label: "CV strength",
      value: cvStrength,
      sub:
        cvStrength != null
          ? "out of 100"
          : hasResume
            ? "Generate report to see"
            : "Upload CV first",
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {kpis.map((kpi, i) => (
        <motion.div
          key={kpi.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: i * 0.08 }}
        >
          <KpiCard kpi={kpi} />
        </motion.div>
      ))}
    </div>
  );
}

function KpiCard({
  kpi,
}: {
  kpi: {
    icon: typeof Mic;
    label: string;
    value: number | null;
    suffix?: string;
    sub: string;
  };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const [displayValue, setDisplayValue] = useState(0);
  const target = kpi.value ?? 0;
  const hasValue = kpi.value != null;

  useEffect(() => {
    if (!isInView || !hasValue) return;
    let frame: number;
    const start = performance.now();
    const duration = 1200;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.floor(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, target, hasValue]);

  return (
    <div ref={ref}>
      <Card className="rounded-xl transition-all hover:border-foreground/20 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            {kpi.label}
          </CardTitle>
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
            }}
          >
            <kpi.icon className="h-4 w-4" style={{ color: ACCENT }} />
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold tabular-nums tracking-tight">
            {hasValue ? displayValue : "—"}
            {hasValue && kpi.suffix && (
              <span className="text-base text-muted-foreground">{kpi.suffix}</span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
        </CardContent>
      </Card>
    </div>
  );
}

/* ── Performance + Action section ───────────────────────────────────────── */

function PerformanceSection({
  interviews,
}: {
  interviews: InterviewListItem[];
}) {
  const data = interviews
    .filter((i) => i.hasEvaluation && i.overallScore != null)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    )
    .map((i) => ({
      label: new Date(i.createdAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      score: i.overallScore as number,
      topic: topicLabel(i),
    }));

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Performance trend
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Overall score across {data.length} evaluated sessions
            </p>
          </div>
          {data.length >= 2 && (
            <Badge variant="outline" className="rounded-md">
              <TrendingUp className="h-3 w-3" style={{ color: ACCENT }} />
              {data[data.length - 1].score - data[0].score > 0 ? "+" : ""}
              {data[data.length - 1].score - data[0].score} pts
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {data.length < 2 ? (
            <div className="flex h-[280px] flex-col items-center justify-center gap-3 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50">
                <Activity className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">Progress curve needs more data</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.length === 0
                    ? "Complete two sessions to unlock the trend view."
                    : "Complete one more session to compare progress."}
                </p>
              </div>
            </div>
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data}
                  margin={{ top: 10, right: 10, bottom: 0, left: -20 }}
                >
                  <defs>
                    <linearGradient id="dashScoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={ACCENT} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="label"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    labelStyle={{ color: "var(--foreground)" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Score"
                    stroke={ACCENT}
                    strokeWidth={2.5}
                    fill="url(#dashScoreGrad)"
                    dot={{
                      r: 4,
                      fill: "var(--background)",
                      stroke: ACCENT,
                      strokeWidth: 2,
                    }}
                    activeDot={{
                      r: 6,
                      fill: ACCENT,
                      stroke: "var(--background)",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function ActionSection({
  hasResume,
  technicalIdentity,
}: {
  hasResume: boolean;
  technicalIdentity: string | null;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.28 }}
      className="flex flex-col gap-4"
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        Quick actions
      </p>
      <DailyChallengeCard />
      <ActionTile
        href="/job-post-interview-builder"
        icon={<BriefcaseBusiness className="h-5 w-5" />}
        title="Job Post Interview Builder"
        text="Paste any external posting and run a job-specific interview."
        accent
      />
      <ActionTile
        href="/interview/sequential/new"
        icon={<Layers className="h-5 w-5" />}
        title="Run a full pipeline"
        text="HR, technical, and live coding in one sitting."
        accent
      />
      <ActionTile
        href="/profile/setup"
        icon={<UserCog className="h-5 w-5" />}
        title="Update profile"
        text="Tune skills, experience, target role, and CV."
      />
      {hasResume && (
        <ActionTile
          href="/resume-analysis"
          icon={<FileText className="h-5 w-5" />}
          title="View CV analysis"
          text="Deep insight report, strengths, gaps, and strategy."
        />
      )}
      {technicalIdentity && (
        <ActionTile
          href="/reports/global"
          icon={<TrendingUp className="h-5 w-5" />}
          title="Career analysis"
          text={technicalIdentity}
          accent
        />
      )}
    </motion.div>
  );
}

function ActionTile({
  href,
  icon,
  title,
  text,
  accent = false,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  text: string;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group flex items-center gap-3 rounded-xl border p-4 transition-all hover:shadow-md ${
        accent
          ? "border-primary/25 bg-primary/5 hover:border-primary/40 hover:bg-primary/10"
          : "border-border bg-card hover:border-foreground/20"
      }`}
    >
      <div
        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${
          accent
            ? "bg-primary/10 text-primary"
            : "border border-border bg-muted/40 text-muted-foreground group-hover:text-foreground"
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-muted-foreground">
          {text}
        </p>
      </div>
      <ArrowRight
        className={`h-4 w-4 flex-shrink-0 transition-all group-hover:translate-x-0.5 ${
          accent ? "text-primary opacity-70 group-hover:opacity-100" : "text-muted-foreground opacity-0 group-hover:opacity-100"
        }`}
      />
    </Link>
  );
}

/* ── Recent interviews ──────────────────────────────────────────────────── */

function RecentInterviewsSection({
  interviews,
}: {
  interviews: InterviewListItem[];
}) {
  const recent = interviews.slice(0, 6);
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.36 }}
    >
      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              Recent interviews
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Newest sessions and their evaluation status
            </p>
          </div>
          <Button asChild variant="ghost" size="sm" className="gap-1 text-xs">
            <Link href="/interviews">
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50">
                <Mic className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">No interviews yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Start your first interview to build a history.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {recent.map((item) => (
                <InterviewRow key={item.id} interview={item} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function InterviewRow({ interview }: { interview: InterviewListItem }) {
  const created = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const topic = topicLabel(interview);
  const href = interview.hasEvaluation
    ? `/interview/${interview.id}/results`
    : resumeInterviewHref(interview);

  return (
    <div className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
      <div
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg"
        style={{
          background: interview.hasEvaluation
            ? `color-mix(in oklch, ${ACCENT} 10%, transparent)`
            : "var(--muted)",
        }}
      >
        {interview.hasEvaluation ? (
          <CheckCircle2 className="h-4 w-4" style={{ color: ACCENT }} />
        ) : interview.status === "PENDING" ||
          interview.status === "IN_PROGRESS" ? (
          <Play className="h-4 w-4 text-foreground" />
        ) : (
          <AlertCircle className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      <Link href={href} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{topic}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {interview.category
            ? INTERVIEW_CATEGORY_LABELS[interview.category]
            : ""}{" "}
          · {created}
        </p>
      </Link>
      {interview.overallScore != null ? (
        <span className="flex-shrink-0 text-sm font-bold tabular-nums">
          {interview.overallScore}
          <span className="text-xs font-normal text-muted-foreground">/100</span>
        </span>
      ) : interview.status === "PENDING" ||
        interview.status === "IN_PROGRESS" ? (
        <div className="flex flex-shrink-0 items-center gap-2">
          <Link
            href={resumeInterviewHref(interview)}
            className="inline-flex items-center gap-1 rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/15"
          >
            Resume
            <ArrowRight className="h-3 w-3" />
          </Link>
          <DeleteInterviewButton interviewId={interview.id} />
        </div>
      ) : (
        <Badge variant="outline" className="flex-shrink-0 rounded-md text-xs">
          {interview.status}
        </Badge>
      )}
    </div>
  );
}

/* ── Readiness section ──────────────────────────────────────────────────── */

function ReadinessSection({
  hasTargetRole,
  hasTechStack,
  hasResume,
  profileCompletion,
}: {
  hasTargetRole: boolean;
  hasTechStack: boolean;
  hasResume: boolean;
  profileCompletion: number;
}) {
  const steps = [
    { done: hasTargetRole, label: "Target role selected" },
    { done: hasTechStack, label: "Tech stack calibrated" },
    { done: hasResume, label: "CV uploaded for analysis" },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.44 }}
    >
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Profile readiness
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Complete these steps to unlock tailored interviews
          </p>
        </CardHeader>
        <CardContent>
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium">
                {profileCompletion}% complete
              </span>
              {profileCompletion === 100 && (
                <Badge
                  variant="outline"
                  className="rounded-md border-success/30 bg-success/10 text-success"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Ready
                </Badge>
              )}
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${profileCompletion}%`,
                  background: `linear-gradient(90deg, ${ACCENT}, oklch(0.58 0.16 296))`,
                }}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.label}
                className={`flex items-center gap-3 rounded-lg border p-3 ${
                  step.done
                    ? "border-success/20 bg-success/5"
                    : "border-border bg-muted/30"
                }`}
              >
                <span
                  className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full ${
                    step.done
                      ? "bg-success/10 text-success"
                      : "border border-border bg-muted/40 text-muted-foreground"
                  }`}
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-muted-foreground" />
                  )}
                </span>
                <span
                  className={`text-sm ${step.done ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

function topicLabel(interview: InterviewListItem): string {
  if (interview.specialization) {
    return SPECIALIZATION_LABELS[interview.specialization];
  }
  if (interview.discipline) {
    return DISCIPLINE_LABELS[interview.discipline];
  }
  if (interview.category) {
    return INTERVIEW_CATEGORY_LABELS[interview.category];
  }
  return "—";
}