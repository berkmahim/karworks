"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATION_LABELS,
  type InterviewListItem,
} from "@/lib/api";

interface ProgressPoint {
  index: number;
  label: string;
  overall: number;
  cv: number | null;
  interview: number | null;
  topic: string;
  difficulty: string;
}

/**
 * Line chart of overall interview scores over time. Renders nothing if the
 * candidate has fewer than two evaluated sessions — the chart needs at least
 * a slope to mean anything.
 */
export function ProgressChart({
  interviews,
}: {
  interviews: InterviewListItem[];
}) {
  const data = useMemo<ProgressPoint[]>(() => {
    return interviews
      .filter((i) => i.hasEvaluation && i.overallScore != null)
      .slice()
      // newest-first → oldest-first so the line moves left-to-right in time
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      )
      .map((i, index) => ({
        index: index + 1,
        label: new Date(i.createdAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        }),
        overall: i.overallScore as number,
        cv: i.cvScore ?? null,
        interview: i.interviewScore ?? null,
        topic: i.specialization
          ? SPECIALIZATION_LABELS[i.specialization]
          : i.discipline
            ? DISCIPLINE_LABELS[i.discipline]
            : i.category
              ? INTERVIEW_CATEGORY_LABELS[i.category]
              : "—",
        difficulty: i.difficulty
          ? INTERVIEW_DIFFICULTY_LABELS[i.difficulty]
          : "—",
      }));
  }, [interviews]);

  if (data.length < 2) {
    return (
      <Card className="bg-card border-border">
        <CardContent className="flex h-56 flex-col items-center justify-center gap-2 text-center">
          <p className="text-sm text-muted-foreground">
            Take at least two interviews to see your progress curve.
          </p>
          <p className="text-xs text-muted-foreground">
            {data.length === 0
              ? "No evaluations yet."
              : "One evaluation so far."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const first = data[0].overall;
  const last = data[data.length - 1].overall;
  const delta = last - first;
  const trendIcon =
    delta > 0 ? (
      <ArrowUpRight className="h-4 w-4 text-emerald-500" />
    ) : delta < 0 ? (
      <ArrowDownRight className="h-4 w-4 text-red-500" />
    ) : (
      <Minus className="h-4 w-4 text-muted-foreground" />
    );
  const trendLabel =
    delta > 0
      ? `+${delta} vs first session — you're improving.`
      : delta < 0
      ? `${delta} vs first session — recent dip to address.`
      : "Holding steady vs your first session.";

  return (
    <Card className="bg-card border-border">
      <CardContent className="flex flex-col gap-4 pt-6">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">
              Score progression
            </p>
            <p className="text-xs text-muted-foreground">
              Overall score across {data.length} evaluated sessions
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {trendIcon}
            <span>{trendLabel}</span>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 6, right: 12, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-border"
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11 }}
                stroke="currentColor"
                className="text-muted-foreground"
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 11 }}
                stroke="currentColor"
                className="text-muted-foreground"
              />
              <Tooltip content={<ChartTooltip />} />
              <Line
                type="monotone"
                dataKey="overall"
                stroke="#60a5fa"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#60a5fa" }}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ProgressPoint }>;
}

function ChartTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-foreground">
        {point.topic} · {point.difficulty}
      </p>
      <p className="text-muted-foreground">{point.label}</p>
      <div className="mt-1.5 grid grid-cols-3 gap-2 tabular-nums">
        <Stat label="CV" value={point.cv} />
        <Stat label="Int" value={point.interview} />
        <Stat label="All" value={point.overall} bold />
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: number | null;
  bold?: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <span
        className={`${bold ? "font-bold text-foreground" : "font-semibold text-foreground"}`}
      >
        {value ?? "—"}
      </span>
      <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}
