"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import {
  DataEmptyState,
  DataMetric,
  DataPanel,
  DataPanelBody,
  DataPanelHeader,
  DataPanelTitle,
} from "@/components/ui/data-display";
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
    return (
      interviews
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
        }))
    );
  }, [interviews]);

  if (data.length < 2) {
    return (
      <DataEmptyState
        title="Progress curve needs more data"
        description={
          data.length === 0
            ? "No evaluated interviews yet. Complete two sessions to unlock the trend view."
            : "One evaluation so far. Complete one more session to compare progress over time."
        }
      />
    );
  }

  const first = data[0].overall;
  const last = data[data.length - 1].overall;
  const delta = last - first;
  const trendIcon =
    delta > 0 ? (
      <ArrowUpRight className="h-4 w-4 text-success" />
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
  const latest = data[data.length - 1].overall;
  const best = Math.max(...data.map((point) => point.overall));

  return (
    <DataPanel>
      <DataPanelHeader>
        <DataPanelTitle
          eyebrow="Performance"
          title="Score progression"
          description={`Overall score across ${data.length} evaluated sessions`}
        />
        <div className="grid grid-cols-3 gap-2">
          <DataMetric
            label="Latest"
            value={latest}
            tone={
              latest >= 80
                ? "success"
                : latest >= 60
                  ? "primary"
                  : latest >= 40
                    ? "warning"
                    : "danger"
            }
          />
          <DataMetric
            label="Best"
            value={best}
            tone={
              best >= 80
                ? "success"
                : best >= 60
                  ? "primary"
                  : best >= 40
                    ? "warning"
                    : "danger"
            }
          />
          <DataMetric
            label="Delta"
            value={delta > 0 ? `+${delta}` : delta}
            tone={delta > 0 ? "success" : delta < 0 ? "danger" : "default"}
          />
        </div>
      </DataPanelHeader>
      <DataPanelBody className="flex flex-col gap-4">
        <div className="flex items-center gap-2 rounded-sm border border-border bg-black/20 px-3 py-2 text-xs text-muted-foreground">
          {trendIcon}
          <span>{trendLabel}</span>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
            >
              <defs>
                <linearGradient
                  id="scoreProgressFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0.26}
                  />
                  <stop
                    offset="72%"
                    stopColor="var(--chart-1)"
                    stopOpacity={0.04}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 8"
                stroke="currentColor"
                className="text-muted/40"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                stroke="currentColor"
                className="text-transparent"
                dy={8}
              />
              <YAxis
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                stroke="currentColor"
                className="text-transparent"
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="overall"
                stroke="var(--chart-1)"
                strokeWidth={3}
                fill="url(#scoreProgressFill)"
                dot={{
                  r: 5,
                  fill: "var(--background)",
                  stroke: "var(--chart-1)",
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 7,
                  fill: "var(--chart-1)",
                  stroke: "var(--background)",
                  strokeWidth: 3,
                }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </DataPanelBody>
    </DataPanel>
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
    <div className="rounded-sm border border-border bg-background/95 px-3 py-2 text-xs  shadow-black/40">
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
