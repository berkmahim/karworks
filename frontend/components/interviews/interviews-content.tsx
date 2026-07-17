"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Mic,
  Play,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Award,
  ListChecks,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InfoHint } from "@/components/ui/info-hint";
import {
  INTERVIEW_CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  SPECIALIZATION_LABELS,
  type InterviewListItem,
} from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

interface InterviewsContentProps {
  interviews: InterviewListItem[];
}

export function InterviewsContent({ interviews }: InterviewsContentProps) {
  const evaluated = interviews.filter((i) => i.hasEvaluation);
  const averageScore =
    evaluated.length > 0
      ? Math.round(
          evaluated.reduce((sum, i) => sum + (i.overallScore ?? 0), 0) /
            evaluated.length,
        )
      : null;

  return (
    <div
      className="flex flex-col gap-6"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
      <HeroSection
        total={interviews.length}
        evaluatedCount={evaluated.length}
        averageScore={averageScore}
      />
      {interviews.length === 0 ? (
        <EmptyState />
      ) : (
        <InterviewList interviews={interviews} />
      )}
    </div>
  );
}

/* ── Hero ──────────────────────────────────────────────────────────── */

function HeroSection({
  total,
  evaluatedCount,
  averageScore,
}: {
  total: number;
  evaluatedCount: number;
  averageScore: number | null;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
    >
      <div
        className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{
          background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})`,
        }}
        aria-hidden
      />
      <div className="relative">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Interview history
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Every session, <span className="kw-gradient-text">one timeline</span>
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          All your past interview sessions and their evaluation scores,
          newest first. Evaluated rows open the full scorecard.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <StatPill
            icon={<Mic className="h-4 w-4" />}
            label="Total sessions"
            value={total}
          />
          <StatPill
            icon={<CheckCircle2 className="h-4 w-4" />}
            label="Evaluated"
            value={evaluatedCount}
          />
          {averageScore != null && (
            <StatPill
              icon={<Award className="h-4 w-4" />}
              label="Average score"
              value={averageScore}
            />
          )}
        </div>
      </div>
    </motion.section>
  );
}

function StatPill({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-2.5">
      <div
        className="flex h-8 w-8 items-center justify-center rounded-lg"
        style={{
          background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
        }}
      >
        <span style={{ color: ACCENT }}>{icon}</span>
      </div>
      <div>
        <p className="text-lg font-bold tabular-nums leading-none">{value}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}

/* ── List ──────────────────────────────────────────────────────────── */

function InterviewList({ interviews }: { interviews: InterviewListItem[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 }}
    >
      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold">
              All sessions
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {interviews.length}{" "}
              {interviews.length === 1 ? "interview" : "interviews"}, newest
              first
            </p>
          </div>
          <InfoHint
            content="CV = score from analyzing your uploaded CV against the target role. Interview = your performance during the conversation itself. Overall = the combined final score blending both."
            label="About these scores"
          />
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {interviews.map((interview) => (
              <InterviewRow key={interview.id} interview={interview} />
            ))}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

function InterviewRow({ interview }: { interview: InterviewListItem }) {
  const date = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const topic = topicLabel(interview);
  const clickable = interview.hasEvaluation;
  const inProgress =
    interview.status === "PENDING" || interview.status === "IN_PROGRESS";

  const row = (
    <div
      className={`group flex flex-wrap items-center gap-4 rounded-lg px-3 py-3 transition-colors sm:flex-nowrap ${
        clickable ? "cursor-pointer hover:bg-muted/50" : ""
      }`}
    >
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
        ) : inProgress ? (
          <Play className="h-4 w-4 text-foreground" />
        ) : (
          <AlertCircle className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{topic}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {interview.category
            ? INTERVIEW_CATEGORY_LABELS[interview.category]
            : ""}{" "}
          · {date}
        </p>
      </div>
      {interview.hasEvaluation ? (
        <div className="flex flex-shrink-0 items-center gap-4">
          <ScoreMini label="CV" value={interview.cvScore} />
          <ScoreMini label="Interview" value={interview.interviewScore} />
          <ScoreMini label="Overall" value={interview.overallScore} strong />
          <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
        </div>
      ) : inProgress ? (
        <Badge
          variant="outline"
          className="flex-shrink-0 gap-1 rounded-md border-warning/30 bg-warning/10 text-xs text-warning"
        >
          <Clock className="h-3 w-3" />
          In progress
        </Badge>
      ) : (
        <Badge
          variant="outline"
          className="flex-shrink-0 gap-1 rounded-md border-destructive/30 bg-destructive/10 text-xs text-destructive"
        >
          <AlertCircle className="h-3 w-3" />
          {interview.status}
        </Badge>
      )}
    </div>
  );

  if (!clickable) return row;

  return (
    <Link href={`/interview/${interview.id}/results`} className="block">
      {row}
    </Link>
  );
}

function ScoreMini({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number | null | undefined;
  strong?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <span
        className={
          strong
            ? "text-sm font-bold tabular-nums"
            : "text-sm tabular-nums text-muted-foreground"
        }
      >
        {value ?? "—"}
      </span>
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────────────────── */

function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 py-16 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50">
        <ListChecks className="h-6 w-6 text-muted-foreground" />
      </div>
      <div>
        <p className="text-sm font-medium">No interviews yet</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Start your first one from the dashboard to populate this history.
        </p>
      </div>
    </motion.div>
  );
}

/* ── Helpers ─────────────────────────────────────────────────────────── */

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
