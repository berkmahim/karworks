"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { Bot, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/info-hint";
import {
  fetchRecruiterJobShortlist,
  type RecruiterJobShortlist,
} from "@/lib/api";
export function JobShortlistCard({ jobId }: { jobId: string }) {
  const { getToken } = useAuth();
  const [shortlist, setShortlist] = useState<RecruiterJobShortlist | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const generate = () => {
    setError(null);
    startTransition(async () => {
      const token = await getToken();
      if (!token) {
        setError("Could not refresh Clerk session.");
        return;
      }
      const next = await fetchRecruiterJobShortlist(token, jobId, 8);
      if (!next) {
        setError("Copilot shortlist could not be generated right now.");
        return;
      }
      setShortlist(next);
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
              <InfoHint content="Ranks candidates for review from existing scores and stage evidence. This is advisory and does not change the hiring pipeline." />{" "}
            </p>{" "}
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
              {" "}
              Top-candidate shortlist{" "}
            </h2>{" "}
          </div>{" "}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={generate}
            disabled={isPending}
            className="gap-2"
          >
            {" "}
            <RefreshCw
              className={["h-4 w-4", isPending ? "animate-spin" : ""].join(" ")}
            />{" "}
            {shortlist ? "Refresh" : "Summarize"}</Button>{" "}
        </div>{" "}
        {shortlist ? (
          <div className="flex flex-col gap-4">
            {" "}
            <p className="text-sm leading-6 text-muted-foreground">
              {" "}
              {shortlist.note}{" "}
              {shortlist.fallback ? " Fallback ranking was used." : ""}{" "}
            </p>{" "}
            {shortlist.ranked.length > 0 ? (
              <div className="grid gap-2">
                {" "}
                {shortlist.ranked.map((candidate) => (
                  <Link
                    key={candidate.sequentialInterviewId}
                    href={`/recruiter/candidates/${candidate.sequentialInterviewId}`}
                    className="rounded-sm border border-border bg-muted/20 p-4 transition-colors hover:border-primary/30 hover:bg-muted/40"
                  >
                    {" "}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      {" "}
                      <div>
                        {" "}
                        <p className="text-sm font-semibold text-foreground">
                          {" "}
                          #{candidate.rank} {candidate.candidateLabel}{" "}
                        </p>{" "}
                        <p className="mt-1 text-sm text-muted-foreground">
                          {" "}
                          {candidate.rationale}{" "}
                        </p>{" "}
                      </div>{" "}
                      <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs font-semibold tabular-nums text-foreground">
                        {" "}
                        {candidate.overallScore ?? "-"} / 100{" "}
                      </span>{" "}
                    </div>{" "}
                  </Link>
                ))}{" "}
              </div>
            ) : (
              <p className="rounded-sm border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                {" "}
                No candidates are available for this job yet.{" "}
              </p>
            )}{" "}
          </div>
        ) : (
          <p className="rounded-sm border border-dashed border-border bg-muted/20 p-5 text-sm text-muted-foreground">
            {" "}
            Generate an advisory shortlist once candidates have started this
            posting. The ranking is based on the recruiter-visible scorecard,
            completion, and stage evidence.{" "}
          </p>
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
