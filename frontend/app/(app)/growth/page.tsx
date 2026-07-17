"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { motion, useInView } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock3,
  ListChecks,
  Loader2,
  Minus,
  Repeat2,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { useLanguage } from "@/components/providers/language-provider";
import {
  fetchProgress,
  fetchSkillGaps,
  fetchLearningLoop,
  type LearningLoopResponse,
  type ProgressResponse,
  type SkillGap,
  type SkillGapResponse,
} from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

type TrendDirection = "up" | "down" | "flat";

function TrendIcon({ direction }: { direction: TrendDirection }) {
  if (direction === "up") return <TrendingUp className="h-4 w-4 text-success" />;
  if (direction === "down")
    return <TrendingDown className="h-4 w-4 text-destructive" />;
  return <Minus className="h-4 w-4 text-muted-foreground" />;
}

function priorityBadgeVariant(
  priority: SkillGap["priority"],
): "default" | "secondary" | "destructive" {
  if (priority === "focus") return "destructive";
  if (priority === "developing") return "secondary";
  return "default";
}

export default function GrowthPage() {
  const { getToken } = useAuth();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<ProgressResponse | null>(null);
  const [skills, setSkills] = useState<SkillGapResponse | null>(null);
  const [loop, setLoop] = useState<LearningLoopResponse | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const token = await getToken();
      if (!token) {
        if (alive) setLoading(false);
        return;
      }
      const [p, s, l] = await Promise.all([
        fetchProgress(token),
        fetchSkillGaps(token),
        fetchLearningLoop(token),
      ]);
      if (!alive) return;
      setProgress(p);
      setSkills(s);
      setLoop(l);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [getToken]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 pt-24">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl"
          style={{
            background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
          }}
        >
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: ACCENT }} />
        </div>
        <p className="text-sm text-muted-foreground">{t("growth.loading")}</p>
      </div>
    );
  }

  const summary = progress?.summary ?? null;
  const timeline = progress?.timeline ?? [];
  const categories = progress?.categories ?? [];

  if (!summary || timeline.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/20 py-16 text-center"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50">
          <ListChecks className="h-6 w-6 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">{t("growth.empty.title")}</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {t("growth.empty.body")}
          </p>
        </div>
        <Button asChild className="rounded-lg">
          <Link href="/start">{t("growth.empty.cta")}</Link>
        </Button>
      </motion.div>
    );
  }

  // Backend returns the timeline oldest-first; show newest-first here.
  const recent = [...timeline].reverse();
  const gaps = skills?.gaps ?? [];
  const strengths = skills?.strengths ?? [];
  const focusInterviewId = skills?.focusInterviewId ?? null;

  return (
    <div
      className="flex flex-col gap-6"
      style={{
        ["--kw-accent" as string]: ACCENT,
        ["--kw-accent-2" as string]: ACCENT_2,
      }}
    >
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
        <p className="relative font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {t("growth.title")}
        </p>
        <h1 className="relative mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          <span className="kw-gradient-text">{t("growth.title")}</span>
        </h1>
        <p className="relative mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          {t("growth.subtitle")}
        </p>
      </motion.section>

      {loop ? <LearningLoopCard loop={loop} /> : null}

      {/* Summary KPIs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiTile
          icon={ListChecks}
          label={t("growth.summary.totalEvaluated")}
          value={summary.totalEvaluated}
        />
        <KpiTile
          icon={Target}
          label={t("growth.summary.average")}
          value={summary.averageOverall}
        />
        <KpiTile
          icon={Award}
          label={t("growth.summary.best")}
          value={summary.bestOverall}
        />
        <KpiTile
          icon={
            summary.trendDirection === "up"
              ? TrendingUp
              : summary.trendDirection === "down"
                ? TrendingDown
                : Minus
          }
          label={t("growth.summary.latest")}
          value={summary.latestOverall}
          sub={`${t(`growth.trend.${summary.trendDirection}`)} ${summary.trend > 0 ? `+${summary.trend}` : summary.trend}`}
        />
      </motion.div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Skill-gap tracker */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.18 }}
        >
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-1">
                {t("growth.skills.title")}
                <InfoHint content={t("growth.skills.hint")} />
              </CardTitle>
              {skills?.summary && (
                <CardDescription>{skills.summary}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground">
                  {t("growth.skills.focusHeading")}
                </h3>
                {gaps.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("growth.skills.noGaps")}
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {gaps.map((gap) => (
                      <SkillRow
                        key={`${gap.category}-${gap.skill}`}
                        skill={gap}
                      />
                    ))}
                  </ul>
                )}
              </section>
              {strengths.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold text-muted-foreground">
                    {t("growth.skills.strengthsHeading")}
                  </h3>
                  <ul className="flex flex-col gap-3">
                    {strengths.map((s) => (
                      <SkillRow key={`${s.category}-${s.skill}`} skill={s} />
                    ))}
                  </ul>
                </section>
              )}
              {focusInterviewId && gaps.length > 0 && (
                <Button
                  asChild
                  variant="outline"
                  className="w-fit rounded-lg"
                >
                  <Link href={`/interview/${focusInterviewId}/results`}>
                    {t("growth.skills.buildPlan")}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Per-category breakdown */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.24 }}
        >
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-1">
                {t("growth.categories.title")}
                <InfoHint content={t("growth.categories.hint")} />
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1">
              {categories.map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/50"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{c.category}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.count} {t("growth.categories.sessions")}
                    </span>
                  </div>
                  <span className="text-lg font-bold tabular-nums">
                    {c.averageOverall}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Score timeline */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.32 }}
      >
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-1">
              {t("growth.timeline.title")}
              <InfoHint content={t("growth.timeline.hint")} />
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1">
            {recent.map((point) => (
              <Link
                key={point.interviewId}
                href={`/interview/${point.interviewId}/results`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted/50"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">
                    {point.category}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(point.date).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <ScorePill
                    label={t("growth.timeline.overall")}
                    value={point.overallScore}
                    strong
                  />
                  <ScorePill
                    label={t("growth.timeline.cv")}
                    value={point.cvScore}
                  />
                  <ScorePill
                    label={t("growth.timeline.interview")}
                    value={point.interviewScore}
                  />
                  {point.deliveryScore !== null && (
                    <ScorePill
                      label={t("growth.timeline.delivery")}
                      value={point.deliveryScore}
                    />
                  )}
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

/* ── KPI tile (with count-up) ───────────────────────────────────────── */

function KpiTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof ListChecks;
  label: string;
  value: number;
  sub?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const start = performance.now();
    const duration = 1000;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.floor(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, value]);

  return (
    <div ref={ref}>
      <Card className="rounded-xl transition-all hover:border-foreground/20 hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            {label}
          </CardTitle>
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{
              background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
            }}
          >
            <Icon className="h-4 w-4" style={{ color: ACCENT }} />
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold tabular-nums tracking-tight">
            {displayValue}
          </p>
          {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
        </CardContent>
      </Card>
    </div>
  );
}

/* ── Learning loop card ─────────────────────────────────────────────── */

function LearningLoopCard({ loop }: { loop: LearningLoopResponse }) {
  const { t } = useLanguage();
  const firstDrills = loop.drills.slice(0, 3);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.04 }}
    >
      <Card className="overflow-hidden rounded-xl border-primary/20 bg-primary/5">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    background: `color-mix(in oklch, ${ACCENT} 10%, transparent)`,
                  }}
                >
                  <Repeat2 className="h-4 w-4" style={{ color: ACCENT }} />
                </div>
                {t("growth.loop.title")}
                <InfoHint content={t("growth.loop.hint")} />
              </CardTitle>
              <CardDescription className="mt-1 max-w-3xl">
                {loop.summary}
              </CardDescription>
            </div>
            <Badge variant="outline" className="rounded-md">
              {t(`growth.loop.${loop.readiness}`)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
          <section className="grid gap-3">
            <h3 className="text-sm font-semibold text-foreground">
              {t("growth.loop.drills")}
            </h3>
            {firstDrills.map((drill) => (
              <div
                key={`${drill.category}-${drill.skill}`}
                className="rounded-lg border border-border bg-background/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-foreground">{drill.skill}</p>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" /> {drill.estimatedMinutes}{" "}
                    min
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {drill.prompt}
                </p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {drill.exercise}
                </p>
              </div>
            ))}
          </section>
          <section className="grid gap-3">
            <h3 className="text-sm font-semibold text-foreground">
              {t("growth.loop.repeat")}
            </h3>
            <div className="rounded-lg border border-border bg-background/70 p-4">
              <p className="text-sm font-medium text-foreground">
                {loop.repeatInterview.category} ·{" "}
                {loop.repeatInterview.difficulty}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {loop.repeatInterview.target}
              </p>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {loop.repeatInterview.reason}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm" className="rounded-lg">
                  <Link href="/start">
                    {t("growth.loop.startRetry")}
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Link>
                </Button>
                {loop.repeatInterview.sourceInterviewId ? (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                  >
                    <Link
                      href={`/interview/${loop.repeatInterview.sourceInterviewId}/results`}
                    >
                      {t("growth.loop.reviewSource")}
                    </Link>
                  </Button>
                ) : null}
              </div>
            </div>
            <ol className="grid gap-2">
              {loop.weeklyRoadmap.slice(0, 5).map((item) => (
                <li
                  key={item}
                  className="grid grid-cols-[auto_1fr] gap-2 text-xs text-muted-foreground"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </section>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Small helpers ──────────────────────────────────────────────────── */

function ScorePill({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <span className="flex flex-col items-center">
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
        {value}
      </span>
    </span>
  );
}

function SkillRow({ skill }: { skill: SkillGap }) {
  const { t } = useLanguage();
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          {skill.skill}
          <Badge
            variant={priorityBadgeVariant(skill.priority)}
            className="rounded-md"
          >
            {t(`growth.skills.priority.${skill.priority}`)}
          </Badge>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-bold tabular-nums">
          {skill.averageScore}
          <TrendIcon
            direction={
              skill.trend > 0 ? "up" : skill.trend < 0 ? "down" : "flat"
            }
          />
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{skill.actionHint}</p>
      <span className="text-[11px] text-muted-foreground">
        {skill.sessionCount} {t("growth.skills.sessionsSuffix")}
      </span>
    </li>
  );
}
