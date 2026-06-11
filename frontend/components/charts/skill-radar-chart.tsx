"use client";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { cn } from "@/lib/utils"; /** One radar axis. `summary` is optional — the chart works without it. */
export interface SkillRatingDatum {
  skill: string;
  score: number;
  summary?: string;
} /** * Palette per `tone`. "theme" follows the light/dark design tokens; * "dark" matches the always-dark coding scorecard so the chart blends * in regardless of the active theme. */
const TONES = {
  theme: {
    card: "border-border bg-card",
    heading: "text-foreground",
    muted: "text-muted-foreground",
    track: "bg-muted",
    chartText: "text-muted-foreground",
    tooltipBg: "var(--card)",
    tooltipBorder: "var(--border)",
    tooltipText: "var(--card-foreground)",
  },
  dark: {
    card: "border-border bg-card",
    heading: "text-foreground",
    muted: "text-muted-foreground",
    track: "bg-muted",
    chartText: "text-muted-foreground",
    tooltipBg: "#0f172a",
    tooltipBorder: "#1e293b",
    tooltipText: "#e2e8f0",
  },
} as const; /** * Reusable per-skill radar chart for interview scorecards. * * Purely presentational — pass a `skills` array, get a radar plus a * per-skill breakdown list. Used on every candidate results page * (Technical, HR, Coding) and intended for reuse on the recruiter side. * * Renders `null` when there is nothing meaningful to plot — fewer than * 3 axes, or no data at all (legacy evaluations that predate skill * ratings) — so callers can drop it in unconditionally. */
export function SkillRadarChart({
  skills,
  title = "Skill breakdown",
  description,
  accentColor = "#60a5fa",
  tone = "theme",
  className,
}: {
  skills: SkillRatingDatum[] | null | undefined;
  title?: string;
  description?: string;
  accentColor?: string;
  tone?: "theme" | "dark";
  className?: string;
}) {
  // A radar needs 3+ points to read as a shape; below that (or with no
  // data — legacy rows) render nothing so callers stay unconditional.
  if (!skills || skills.length < 3) return null;
  const t = TONES[tone];
  // Recharts wants one flat row per axis; clamp to 0-100 so the outer
  // ring is always the same scale (essential for comparing candidates).
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const data = skills.map((s) => ({ skill: s.skill, score: clamp(s.score) }));
  const average = Math.round(
    data.reduce((sum, d) => sum + d.score, 0) / data.length,
  );
  return (
    <div className={cn("rounded-sm border p-5", t.card, className)}>
      {" "}
      <div className="flex items-baseline justify-between gap-3">
        {" "}
        <div>
          {" "}
          <h2 className={cn("text-sm font-semibold", t.heading)}>
            {title}
          </h2>{" "}
          {description && (
            <p className={cn("mt-0.5 text-xs", t.muted)}>{description}</p>
          )}{" "}
        </div>{" "}
        <div className="text-right">
          {" "}
          <div className={cn("text-2xl font-bold tabular-nums", t.heading)}>
            {" "}
            {average}{" "}
          </div>{" "}
          <div className={cn("text-[10px] uppercase tracking-wider", t.muted)}>
            {" "}
            avg / 100{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
        {" "}
        {/* Radar — `currentColor` lets the grid + axis labels inherit the wrapper's muted text colour, so the chart adapts per tone. */}{" "}
        <div className={cn("h-[260px] w-full", t.chartText)}>
          {" "}
          <ResponsiveContainer width="100%" height="100%">
            {" "}
            <RadarChart data={data} outerRadius="70%">
              {" "}
              <PolarGrid stroke="currentColor" strokeOpacity={0.3} />{" "}
              <PolarAngleAxis
                dataKey="skill"
                tick={{ fontSize: 11, fill: "currentColor" }}
              />{" "}
              <PolarRadiusAxis
                domain={[0, 100]}
                tick={false}
                axisLine={false}
              />{" "}
              <Radar
                name="Score"
                dataKey="score"
                stroke={accentColor}
                fill={accentColor}
                fillOpacity={0.35}
              />{" "}
              <Tooltip
                formatter={(value) => [`${value as number} / 100`, "Score"]}
                contentStyle={{
                  background: t.tooltipBg,
                  border: `1px solid ${t.tooltipBorder}`,
                  borderRadius: 8,
                  fontSize: 12,
                  color: t.tooltipText,
                }}
              />{" "}
            </RadarChart>{" "}
          </ResponsiveContainer>{" "}
        </div>{" "}
        {/* Per-skill breakdown — the radar shows shape, this shows the numbers + the evaluator's one-line rationale per skill. */}{" "}
        <ul className="flex flex-col justify-center gap-2.5">
          {" "}
          {skills.map((s) => {
            const score = clamp(s.score);
            return (
              <li key={s.skill} className="flex flex-col gap-1">
                {" "}
                <div className="flex items-center justify-between gap-3">
                  {" "}
                  <span className={cn("text-xs font-medium", t.heading)}>
                    {" "}
                    {s.skill}{" "}
                  </span>{" "}
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      scoreTone(score),
                    )}
                  >
                    {" "}
                    {score}{" "}
                  </span>{" "}
                </div>{" "}
                <div
                  className={cn(
                    "h-1.5 w-full overflow-hidden rounded-full",
                    t.track,
                  )}
                >
                  {" "}
                  <div
                    className={cn("h-full rounded-full", scoreBar(score))}
                    style={{ width: `${score}%` }}
                  />{" "}
                </div>{" "}
                {s.summary && (
                  <p className={cn("text-[11px] leading-relaxed", t.muted)}>
                    {" "}
                    {s.summary}{" "}
                  </p>
                )}{" "}
              </li>
            );
          })}{" "}
        </ul>{" "}
      </div>{" "}
    </div>
  );
} /** Text colour for a 0-100 score — green / blue / amber / red bands. */
function scoreTone(score: number): string {
  if (score >= 80)
    return "text-emerald-500 dark:text-emerald-600 dark:text-emerald-400";
  if (score >= 60) return "text-zinc-500 dark:text-zinc-600 dark:text-zinc-400";
  if (score >= 40)
    return "text-amber-500 dark:text-amber-600 dark:text-amber-400";
  return "text-red-500 dark:text-red-600 dark:text-red-400";
} /** Progress-bar fill colour for a 0-100 score. */
function scoreBar(score: number): string {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 60) return "bg-zinc-500";
  if (score >= 40) return "bg-amber-500";
  return "bg-red-500";
}
