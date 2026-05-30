"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowRight,
  Minus,
  Sparkles,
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
  type ProgressResponse,
  type SkillGap,
  type SkillGapResponse,
} from "@/lib/api";

type TrendDirection = "up" | "down" | "flat";

function TrendIcon({ direction }: { direction: TrendDirection }) {
  if (direction === "up")
    return <TrendingUp className="h-4 w-4 text-emerald-500" />;
  if (direction === "down")
    return <TrendingDown className="h-4 w-4 text-rose-500" />;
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

  useEffect(() => {
    let alive = true;
    void (async () => {
      const token = await getToken();
      if (!token) {
        if (alive) setLoading(false);
        return;
      }
      const [p, s] = await Promise.all([
        fetchProgress(token),
        fetchSkillGaps(token),
      ]);
      if (!alive) return;
      setProgress(p);
      setSkills(s);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [getToken]);

  if (loading) {
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">
        {t("growth.loading")}
      </p>
    );
  }

  const summary = progress?.summary ?? null;
  const timeline = progress?.timeline ?? [];
  const categories = progress?.categories ?? [];

  if (!summary || timeline.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
          <Sparkles className="h-8 w-8 text-primary" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">{t("growth.empty.title")}</h2>
            <p className="text-sm text-muted-foreground">
              {t("growth.empty.body")}
            </p>
          </div>
          <Button asChild>
            <Link href="/start">{t("growth.empty.cta")}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Backend returns the timeline oldest-first; show newest-first here.
  const recent = [...timeline].reverse();
  const gaps = skills?.gaps ?? [];
  const strengths = skills?.strengths ?? [];
  const focusInterviewId = skills?.focusInterviewId ?? null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("growth.title")}
        </h1>
        <p className="text-sm text-muted-foreground">{t("growth.subtitle")}</p>
      </header>

      {/* Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1">
            {t("growth.summary.title")}
            <InfoHint content={t("growth.summary.hint")} />
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <SummaryStat
            label={t("growth.summary.totalEvaluated")}
            value={String(summary.totalEvaluated)}
          />
          <SummaryStat
            label={t("growth.summary.average")}
            value={String(summary.averageOverall)}
          />
          <SummaryStat
            label={t("growth.summary.best")}
            value={String(summary.bestOverall)}
          />
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">
              {t("growth.summary.latest")}
            </span>
            <span className="flex items-center gap-1.5 text-2xl font-semibold">
              {summary.latestOverall}
              <TrendIcon direction={summary.trendDirection} />
            </span>
            <span className="text-xs text-muted-foreground">
              {t(`growth.trend.${summary.trendDirection}`)}{" "}
              {summary.trend > 0 ? `+${summary.trend}` : summary.trend}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Skill-gap tracker */}
        <Card>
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
                    <SkillRow key={`${gap.category}-${gap.skill}`} skill={gap} />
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
              <Button asChild variant="outline" className="w-fit">
                <Link href={`/interview/${focusInterviewId}/results`}>
                  {t("growth.skills.buildPlan")}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Per-category breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1">
              {t("growth.categories.title")}
              <InfoHint content={t("growth.categories.hint")} />
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {categories.map((c) => (
              <div
                key={c.category}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
              >
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{c.category}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.count} {t("growth.categories.sessions")}
                  </span>
                </div>
                <span className="text-lg font-semibold">{c.averageOverall}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Score timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1">
            {t("growth.timeline.title")}
            <InfoHint content={t("growth.timeline.hint")} />
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {recent.map((point) => (
            <Link
              key={point.interviewId}
              href={`/interview/${point.interviewId}/results`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:bg-accent"
            >
              <div className="flex flex-col">
                <span className="text-sm font-medium">{point.category}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(point.date).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs">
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
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-2xl font-semibold">{value}</span>
    </div>
  );
}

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
      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className={strong ? "text-sm font-semibold" : "text-sm"}>
        {value}
      </span>
    </span>
  );
}

function SkillRow({ skill }: { skill: SkillGap }) {
  const { t } = useLanguage();
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          {skill.skill}
          <Badge variant={priorityBadgeVariant(skill.priority)}>
            {t(`growth.skills.priority.${skill.priority}`)}
          </Badge>
        </span>
        <span className="flex items-center gap-1.5 text-sm font-semibold">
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
