"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useInView,
} from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Mic,
  Code2,
  TrendingUp,
  TrendingDown,
  FileText,
  Award,
  Clock,
  ArrowRight,
  Play,
  CheckCircle2,
  Circle,
  Target,
  Zap,
  Activity,
  Calendar,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/**
 * Sample dashboard page — premium SaaS direction.
 *
 * Self-contained mock dashboard showcasing the visual language (gradient
 * accents, glass surfaces, framer-motion entrance animations, recharts
 * visualizations) applied to the app panel. Uses static sample data so it
 * renders without the backend. Does NOT replace the real /dashboard route.
 */

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

const trendData = [
  { name: "W1", score: 58, benchmark: 55 },
  { name: "W2", score: 62, benchmark: 56 },
  { name: "W3", score: 55, benchmark: 58 },
  { name: "W4", score: 71, benchmark: 60 },
  { name: "W5", score: 68, benchmark: 61 },
  { name: "W6", score: 78, benchmark: 62 },
  { name: "W7", score: 82, benchmark: 64 },
  { name: "W8", score: 79, benchmark: 65 },
];

const skillData = [
  { skill: "System design", score: 78, fullMark: 100 },
  { skill: "Communication", score: 85, fullMark: 100 },
  { skill: "Problem solving", score: 72, fullMark: 100 },
  { skill: "Code quality", score: 81, fullMark: 100 },
  { skill: "English fluency", score: 90, fullMark: 100 },
  { skill: "Behavioral", score: 69, fullMark: 100 },
];

const categoryData = [
  { name: "Technical", value: 12, color: ACCENT },
  { name: "Coding", value: 8, color: ACCENT_2 },
  { name: "English", value: 5, color: "oklch(0.7 0.12 200)" },
  { name: "Behavioral", value: 7, color: "oklch(0.65 0.14 160)" },
];

const recentInterviews = [
  {
    id: 1,
    title: "Senior Backend Engineer — System Design",
    category: "Technical",
    score: 82,
    date: "Jul 12",
    status: "scored" as const,
  },
  {
    id: 2,
    title: "Live Coding — Graph Traversal",
    category: "Coding",
    score: 75,
    date: "Jul 10",
    status: "scored" as const,
  },
  {
    id: 3,
    title: "English Proficiency — Spoken Assessment",
    category: "English",
    score: 90,
    date: "Jul 8",
    status: "scored" as const,
  },
  {
    id: 4,
    title: "Behavioral — Leadership Scenarios",
    category: "Behavioral",
    score: null,
    date: "Jul 13",
    status: "in_progress" as const,
  },
  {
    id: 5,
    title: "Full Pipeline — Staff Engineer",
    category: "Pipeline",
    score: null,
    date: "Jul 14",
    status: "pending" as const,
  },
];

const activityFeed = [
  {
    icon: Award,
    title: "New personal best on English Proficiency",
    detail: "Scored 90/100 — CEFR C1 level",
    time: "2h ago",
    accent: true,
  },
  {
    icon: CheckCircle2,
    title: "System Design interview evaluated",
    detail: "Rubric scored, transcript attached",
    time: "5h ago",
    accent: false,
  },
  {
    icon: Zap,
    title: "Daily challenge completed",
    detail: "Graph traversal · +12 XP",
    time: "1d ago",
    accent: false,
  },
  {
    icon: FileText,
    title: "Job-fit report generated",
    detail: "Senior Backend Engineer at Acme Corp",
    time: "2d ago",
    accent: false,
  },
  {
    icon: Target,
    title: "Weekly goal reached",
    detail: "3 interviews this week",
    time: "3d ago",
    accent: false,
  },
];

const goals = [
  { label: "Weekly interviews", current: 3, target: 5, unit: "" },
  { label: "Avg score target", current: 82, target: 85, unit: "" },
  { label: "Skill gaps closed", current: 4, target: 6, unit: "" },
];

export default function SampleDashboardPage() {
  return (
    <div className="flex flex-col gap-6" style={{ ["--kw-accent" as string]: ACCENT, ["--kw-accent-2" as string]: ACCENT_2 }}>
      <WelcomeHeader />
      <KpiRow />
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <PerformanceChart />
        <CategoryBreakdown />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr_1fr]">
        <SkillBreakdown />
        <RecentInterviews />
        <GoalsAndActivity />
      </div>
    </div>
  );
}

/* ── Welcome header ─────────────────────────────────────────────────────── */

function WelcomeHeader() {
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
        style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})` }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">{today}</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            Welcome back, <span className="kw-gradient-text">Candidate</span>
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            You&apos;re on a 3-week streak. Your average score is up 12 points
            from last month — keep the momentum going.
          </p>
        </div>
        <div className="flex flex-shrink-0 gap-3">
          <Button size="lg" className="gap-2 rounded-lg">
            <Play className="h-4 w-4" />
            Start interview
          </Button>
          <Button variant="outline" size="lg" className="gap-2 rounded-lg">
            <Target className="h-4 w-4" />
            View goals
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/* ── KPI row ────────────────────────────────────────────────────────────── */

function KpiRow() {
  const kpis = [
    {
      icon: Mic,
      label: "Interviews completed",
      value: 27,
      trend: 12,
      trendUp: true,
      sub: "vs last month",
      spark: [20, 22, 21, 24, 26, 25, 27],
    },
    {
      icon: Award,
      label: "Average score",
      value: 78,
      trend: 8,
      trendUp: true,
      sub: "out of 100",
      spark: [58, 62, 55, 71, 68, 78, 82],
    },
    {
      icon: TrendingUp,
      label: "Benchmark percentile",
      value: 84,
      trend: 5,
      trendUp: true,
      sub: "top 16% of cohort",
      spark: [60, 65, 70, 72, 78, 81, 84],
    },
    {
      icon: Activity,
      label: "Practice streak",
      value: 21,
      trend: 3,
      trendUp: true,
      sub: "days in a row",
      spark: [10, 12, 14, 16, 18, 20, 21],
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
    value: number;
    trend: number;
    trendUp: boolean;
    sub: string;
    spark: number[];
  };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const start = performance.now();
    const duration = 1200;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.floor(kpi.value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isInView, kpi.value]);

  const sparkData = kpi.spark.map((v, idx) => ({ idx, value: v }));

  return (
    <div ref={ref}>
      <Card className="rounded-xl transition-all hover:border-foreground/20 hover:shadow-lg">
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
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-2xl font-bold tabular-nums tracking-tight">
                {displayValue}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
            </div>
            <div
              className={`flex items-center gap-1 text-xs font-medium ${
                kpi.trendUp ? "text-success" : "text-destructive"
              }`}
            >
              {kpi.trendUp ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {kpi.trend}%
            </div>
          </div>
          <div className="mt-3 h-10">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
                <defs>
                  <linearGradient id={`spark-${kpi.label}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ACCENT} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={ACCENT}
                  strokeWidth={2}
                  fill={`url(#spark-${kpi.label})`}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ── Performance chart ──────────────────────────────────────────────────── */

function PerformanceChart() {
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
              Your score vs. cohort benchmark over 8 weeks
            </p>
          </div>
          <Badge variant="outline" className="rounded-md">
            <TrendingUp className="h-3 w-3" style={{ color: ACCENT }} />
            +24% improvement
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ACCENT} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="benchGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={ACCENT_2} stopOpacity={0.15} />
                    <stop offset="100%" stopColor={ACCENT_2} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="name"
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
                  domain={[40, 100]}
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
                  name="Your score"
                  stroke={ACCENT}
                  strokeWidth={2.5}
                  fill="url(#scoreGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="benchmark"
                  name="Benchmark"
                  stroke={ACCENT_2}
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  fill="url(#benchGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Category breakdown (donut) ─────────────────────────────────────────── */

function CategoryBreakdown() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.28 }}
    >
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Interview mix
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            By category, last 30 days
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            <div className="relative h-[180px] w-[180px] flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold tabular-nums">32</span>
                <span className="text-xs text-muted-foreground">total</span>
              </div>
            </div>
            <div className="flex-1 space-y-3">
              {categoryData.map((cat) => (
                <div key={cat.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ background: cat.color }}
                    />
                    <span className="text-sm">{cat.name}</span>
                  </div>
                  <span className="text-sm font-medium tabular-nums">
                    {cat.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Skill breakdown (bar chart) ────────────────────────────────────────── */

function SkillBreakdown() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.36 }}
    >
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            Skill scores
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Across all evaluated interviews
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={skillData}
                layout="vertical"
                margin={{ top: 0, right: 10, bottom: 0, left: 0 }}
              >
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  stroke="var(--muted-foreground)"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="skill"
                  stroke="var(--muted-foreground)"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  width={90}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  cursor={{ fill: "var(--muted)", opacity: 0.3 }}
                />
                <Bar
                  dataKey="score"
                  radius={[0, 6, 6, 0]}
                  fill={ACCENT}
                  barSize={16}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Recent interviews ──────────────────────────────────────────────────── */

function RecentInterviews() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.44 }}
    >
      <Card className="rounded-xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">
            Recent interviews
          </CardTitle>
          <Button variant="ghost" size="sm" className="gap-1 text-xs">
            View all
            <ArrowRight className="h-3 w-3" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-1">
          {recentInterviews.map((item) => (
            <div
              key={item.id}
              className="group flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50"
            >
              <div
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg"
                style={{
                  background:
                    item.status === "scored"
                      ? `color-mix(in oklch, ${ACCENT} 10%, transparent)`
                      : "var(--muted)",
                }}
              >
                {item.status === "scored" ? (
                  <CheckCircle2
                    className="h-4 w-4"
                    style={{ color: ACCENT }}
                  />
                ) : item.status === "in_progress" ? (
                  <Play className="h-4 w-4 text-foreground" />
                ) : (
                  <Circle className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {item.category} · {item.date}
                </p>
              </div>
              {item.score != null ? (
                <span className="flex-shrink-0 text-sm font-bold tabular-nums">
                  {item.score}
                  <span className="text-xs font-normal text-muted-foreground">
                    /100
                  </span>
                </span>
              ) : (
                <Badge
                  variant={item.status === "in_progress" ? "default" : "outline"}
                  className="flex-shrink-0 rounded-md"
                >
                  {item.status === "in_progress" ? "In progress" : "Pending"}
                </Badge>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </motion.div>
  );
}

/* ── Goals + Activity ───────────────────────────────────────────────────── */

function GoalsAndActivity() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.52 }}
      className="flex flex-col gap-6"
    >
      <GoalsCard />
      <ActivityCard />
    </motion.div>
  );
}

function GoalsCard() {
  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Weekly goals</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {goals.map((goal) => {
          const pct = Math.min((goal.current / goal.target) * 100, 100);
          const data = [{ name: goal.label, value: pct, fill: ACCENT }];
          return (
            <div key={goal.label} className="flex items-center gap-4">
              <div className="relative h-14 w-14 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart
                    data={data}
                    innerRadius="70%"
                    outerRadius="100%"
                    startAngle={90}
                    endAngle={-270}
                  >
                    <RadialBar
                      dataKey="value"
                      cornerRadius={6}
                      background={{ fill: "var(--muted)" }}
                    />
                  </RadialBarChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs font-bold tabular-nums">
                    {goal.current}
                    <span className="text-muted-foreground">
                      /{goal.target}
                    </span>
                  </span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{goal.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {pct >= 100
                    ? "Completed"
                    : `${goal.target - goal.current} to go`}
                </p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

function ActivityCard() {
  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle className="text-base font-semibold">Activity</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="relative">
          <div
            className="absolute bottom-2 left-[15px] top-2 w-px"
            style={{ background: "var(--border)" }}
            aria-hidden
          />
          <div className="space-y-4">
            {activityFeed.map((item, i) => (
              <div key={i} className="relative flex items-start gap-3">
                <div
                  className="relative z-10 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border"
                  style={{
                    borderColor: item.accent ? ACCENT : "var(--border)",
                    background: item.accent
                      ? `color-mix(in oklch, ${ACCENT} 12%, transparent)`
                      : "var(--card)",
                  }}
                >
                  <item.icon
                    className="h-4 w-4"
                    style={{ color: item.accent ? ACCENT : "var(--muted-foreground)" }}
                  />
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-sm font-medium leading-5">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {item.detail}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    {item.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}