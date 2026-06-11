"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Flame, Loader2, ArrowRight, CheckCircle2, Play } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  fetchDailyChallenge,
  startDailyChallenge,
  type DailyChallengeStatus,
} from "@/lib/api"; /** * Dashboard widget for the Daily Challenge. * * State machine: * - Loading → spinner placeholder. * - No data (null from API) → render nothing. The dashboard layout handles * the absence gracefully and we never want to show a broken-looking * placeholder if the backend is down. * - Not attempted → primary "Start" CTA. * - Attempted but not completed → secondary "Resume" CTA, deep-links into * the existing attempt instead of creating a new one. * - Completed → green "Done for today" state with a link to the scorecard. * * The fetch is deliberately client-side. If we did it server-side via the * dashboard's await chain, every page navigation would hit the API; here * the browser cache + the no-store header keeps things fresh on real * navigation but instant on tab-back. */
export function DailyChallengeCard() {
  const { getToken, isLoaded } = useAuth();
  const router = useRouter();
  const [status, setStatus] = useState<DailyChallengeStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const result = await fetchDailyChallenge(token);
      if (cancelled) return;
      setStatus(result);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, getToken]);
  const handleStart = async () => {
    if (!status) return;
    setStarting(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      // For "resume" we already know the attempt id — skip the round-trip.
      const id =
        status.attemptInterviewId && !status.completed
          ? status.attemptInterviewId
          : await startDailyChallenge(token);
      router.push(`/interview/${id}`);
    } catch {
      setStarting(false);
    }
  };
  if (loading) {
    return (
      <Card className="bg-card border-border">
        {" "}
        <CardContent className="flex items-center gap-3 p-5">
          {" "}
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />{" "}
          <span className="text-sm text-muted-foreground">
            {" "}
            Loading today&apos;s challenge…{" "}
          </span>{" "}
        </CardContent>{" "}
      </Card>
    );
  }
  if (!status) return null;
  return (
    <Card className="relative overflow-hidden border-primary/25 bg-card/80">
      {" "}
      <CardContent className="relative flex flex-col gap-3 p-5">
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            {" "}
            <Flame className="h-3.5 w-3.5" /> Daily challenge ·{" "}
            {status.date}{" "}
          </div>{" "}
          {status.completed && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-600 dark:text-emerald-400">
              {" "}
              <CheckCircle2 className="h-3 w-3" /> Done{" "}
            </span>
          )}{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <p className="text-xs text-muted-foreground">
            {" "}
            {status.topic} · {status.difficulty.toLowerCase()}{" "}
          </p>{" "}
          <p className="text-sm font-medium text-foreground leading-snug line-clamp-3">
            {" "}
            {status.question}{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex items-center justify-between gap-2 pt-1">
          {" "}
          {status.completed ? (
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 w-full"
              onClick={() =>
                status.attemptInterviewId &&
                router.push(`/interview/${status.attemptInterviewId}/results`)
              }
            >
              {" "}
              View today&apos;s scorecard{" "}
              <ArrowRight className="h-3.5 w-3.5" /></Button>
          ) : (
            <Button
              size="sm"
              onClick={handleStart}
              disabled={starting}
              className="gap-1.5 w-full"
            >
              {" "}
              {starting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}{" "}
              {status.attempted
                ? starting
                  ? "Resuming…"
                  : "Resume challenge"
                : starting
                  ? "Starting…"
                  : "Start the 5-minute challenge"}</Button>
          )}{" "}
        </div>{" "}
      </CardContent>{" "}
    </Card>
  );
}
