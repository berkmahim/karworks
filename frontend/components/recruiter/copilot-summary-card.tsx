"use client";
import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { Bot, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import {
  fetchRecruiterCandidateCopilot,
  type RecruiterCandidateCopilotSummary,
} from "@/lib/api";
export function CopilotSummaryCard({
  sequentialInterviewId,
  initialSummary,
}: {
  sequentialInterviewId: string;
  initialSummary: RecruiterCandidateCopilotSummary | null;
}) {
  const { getToken } = useAuth();
  const [summary, setSummary] = useState(initialSummary);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const regenerate = () => {
    setError(null);
    startTransition(async () => {
      const token = await getToken();
      if (!token) {
        setError("Could not refresh Clerk session.");
        return;
      }
      const next = await fetchRecruiterCandidateCopilot(
        token,
        sequentialInterviewId,
        true,
      );
      if (!next) {
        setError("Copilot summary could not be generated right now.");
        return;
      }
      setSummary(next);
    });
  };
  return (
    <Card className="border-border bg-card">
      {" "}
      <CardContent className="flex flex-col gap-5 p-6">
        {" "}
        <div className="flex flex-wrap items-start justify-between gap-4">
          {" "}
          <div>
            {" "}
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              {" "}
              <Bot className="h-3.5 w-3.5" /> Recruiter Copilot{" "}
              <InfoHint content="Advisory decision support generated from this candidate's scorecard. It never changes pipeline status or makes an automated hiring decision." />{" "}
            </p>{" "}
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
              {" "}
              Candidate reviewer brief{" "}
            </h2>{" "}
          </div>{" "}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={regenerate}
            disabled={isPending}
            className="gap-2"
          >
            {" "}
            <RefreshCw
              className={["h-4 w-4", isPending ? "animate-spin" : ""].join(" ")}
            />{" "}
            {summary ? "Regenerate" : "Generate"}</Button>{" "}
        </div>{" "}
        {summary ? (
          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            {" "}
            <div className="rounded-sm border border-border bg-muted/20 p-4">
              {" "}
              <p className="text-sm leading-6 text-muted-foreground">
                {" "}
                {summary.summary}{" "}
              </p>{" "}
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {" "}
                <ShieldCheck className="h-4 w-4 text-primary" />{" "}
                <span>{summary.recommendation}</span>{" "}
                {summary.fallback && (
                  <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                    {" "}
                    fallback{" "}
                  </span>
                )}{" "}
              </div>{" "}
            </div>{" "}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {" "}
              <CopilotList title="Strengths" items={summary.strengths} />{" "}
              <CopilotList title="Risks" items={summary.risks} />{" "}
            </div>{" "}
          </div>
        ) : (
          <div className="rounded-sm border border-dashed border-border bg-muted/20 p-5 text-sm text-muted-foreground">
            {" "}
            Generate a reviewer brief after the candidate has enough stage
            evidence. The output is stored for quick future review.{" "}
          </div>
        )}{" "}
        {error && (
          <p className="rounded-sm border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {" "}
            {error}{" "}
          </p>
        )}{" "}
      </CardContent>{" "}
    </Card>
  );
}
function CopilotList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      {" "}
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {" "}
        {title}{" "}
      </h3>{" "}
      <ul className="mt-2 flex flex-col gap-1.5">
        {" "}
        {items.length > 0 ? (
          items.map((item, index) => (
            <li key={`${title}-${index}`} className="text-sm text-foreground">
              {" "}
              {item}{" "}
            </li>
          ))
        ) : (
          <li className="text-sm text-muted-foreground">No items captured.</li>
        )}{" "}
      </ul>{" "}
    </div>
  );
}
