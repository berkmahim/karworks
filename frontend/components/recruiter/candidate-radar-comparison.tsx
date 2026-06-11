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
import type { RecruiterRadarResponse } from "@/lib/api";
const COLORS = ["#34d399", "#60a5fa", "#f472b6"];
interface RadarRow {
  skill: string;
  [candidateLabel: string]: string | number;
} /** * Multi-candidate radar overlay for recruiter comparison. It accepts the * backend's normalized shared axes, so every candidate has a value for every * skill and Recharts can draw comparable polygons. */
export function CandidateRadarComparison({
  radar,
}: {
  radar: RecruiterRadarResponse | null;
}) {
  if (!radar || radar.skills.length < 3 || radar.candidates.length < 2) {
    return (
      <div className="rounded-sm border border-border bg-card p-6">
        {" "}
        <p className="text-sm font-medium text-foreground">
          {" "}
          Comparison radar{" "}
        </p>{" "}
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {" "}
          Select candidates with completed skill ratings to compare their
          strengths on the same axes.{" "}
        </p>{" "}
      </div>
    );
  }
  const data: RadarRow[] = radar.skills.map((skill) => {
    const row: RadarRow = { skill };
    for (const candidate of radar.candidates) {
      row[candidate.candidateLabel] =
        candidate.axes.find((axis) => axis.skill === skill)?.score ?? 0;
    }
    return row;
  });
  return (
    <div className="rounded-sm border border-border bg-card p-5">
      {" "}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        {" "}
        <div>
          {" "}
          <h2 className="text-sm font-semibold text-foreground">
            {" "}
            Candidate comparison{" "}
          </h2>{" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            Selected candidates, normalized across shared skill axes.{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex flex-wrap gap-2">
          {" "}
          {radar.candidates.map((candidate, index) => (
            <span
              key={candidate.sequentialInterviewId}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2 py-1 text-[11px] text-muted-foreground"
            >
              {" "}
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />{" "}
              {candidate.candidateLabel}{" "}
            </span>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      <div className="mt-4 h-[320px] text-muted-foreground">
        {" "}
        <ResponsiveContainer width="100%" height="100%">
          {" "}
          <RadarChart data={data} outerRadius="72%">
            {" "}
            <PolarGrid stroke="currentColor" strokeOpacity={0.25} />{" "}
            <PolarAngleAxis
              dataKey="skill"
              tick={{ fontSize: 11, fill: "currentColor" }}
            />{" "}
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />{" "}
            {radar.candidates.map((candidate, index) => (
              <Radar
                key={candidate.sequentialInterviewId}
                name={candidate.candidateLabel}
                dataKey={candidate.candidateLabel}
                stroke={COLORS[index % COLORS.length]}
                fill={COLORS[index % COLORS.length]}
                fillOpacity={0.18}
              />
            ))}{" "}
            <Tooltip
              formatter={(value) => [`${value as number} / 100`, "Score"]}
              contentStyle={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--card-foreground)",
              }}
            />{" "}
          </RadarChart>{" "}
        </ResponsiveContainer>{" "}
      </div>{" "}
    </div>
  );
}
