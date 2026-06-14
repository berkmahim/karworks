"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ArrowLeft, Bot, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  fetchAiUsageScenario,
  submitAiUsageAssessment,
  type AiUsageScenario,
} from "@/lib/api";

export default function AiUsageAssessmentPage() {
  const params = useParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();
  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);

  const [scenario, setScenario] = useState<AiUsageScenario | null>(null);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    void getToken().then(async (token) => {
      if (!token) {
        router.push("/sign-in");
        return;
      }
      try {
        const loaded = await fetchAiUsageScenario(interviewId, token);
        if (cancelled) return;
        setScenario(loaded);
        setResponses(
          Object.fromEntries(loaded.tasks.map((task) => [task.id, ""])),
        );
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load task");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [getToken, interviewId, isLoaded, router]);

  const canSubmit = useMemo(() => {
    if (!scenario || submitting) return false;
    return scenario.tasks.every(
      (task) => (responses[task.id] ?? "").trim().length >= 20,
    );
  }, [responses, scenario, submitting]);

  const handleSubmit = async () => {
    if (!scenario) return;
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      await submitAiUsageAssessment(
        interviewId,
        token,
        scenario.tasks.map((task) => ({
          taskId: task.id,
          response: responses[task.id] ?? "",
        })),
      );
      router.push(`/interview/${interviewId}/results`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!scenario) {
    return (
      <main className="min-h-screen bg-background px-6 py-10 text-foreground">
        <div className="mx-auto max-w-3xl">
          <Button variant="ghost" onClick={() => router.push("/start")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <p className="mt-8 text-sm text-red-600 dark:text-red-400">
            {error ?? "Scenario unavailable."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground md:px-8">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[0.9fr_1.4fr]">
        <aside className="space-y-4">
          <Button
            variant="ghost"
            className="gap-2"
            onClick={() => router.back()}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <Card className="border-border bg-card p-6">
            <Badge variant="outline" className="mb-4 rounded-sm">
              AI Usage
            </Badge>
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  {scenario.title}
                </h1>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {scenario.brief}
                </p>
              </div>
              <Bot className="h-7 w-7 shrink-0 text-muted-foreground" />
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-xs">
              <div>
                <dt className="text-muted-foreground">Mode</dt>
                <dd className="mt-1 font-medium">
                  {scenario.kind === "BUG_GUIDANCE"
                    ? "Bug guidance"
                    : "Prompt authoring"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Level</dt>
                <dd className="mt-1 font-medium">{scenario.difficulty}</dd>
              </div>
            </dl>
          </Card>
        </aside>

        <section className="space-y-4">
          {scenario.tasks.map((task, index) => (
            <Card key={task.id} className="border-border bg-card p-5">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                Task {index + 1}
              </p>
              <h2 className="mt-2 text-base font-semibold">{task.prompt}</h2>
              <textarea
                value={responses[task.id] ?? ""}
                onChange={(event) =>
                  setResponses((current) => ({
                    ...current,
                    [task.id]: event.target.value,
                  }))
                }
                rows={8}
                maxLength={8000}
                className="mt-4 w-full resize-y rounded-sm border border-border bg-background px-3 py-3 font-mono text-sm leading-6 outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary"
                placeholder="Write the prompt or prompt sequence you would give an AI assistant..."
              />
              <p className="mt-2 text-xs text-muted-foreground">
                {(responses[task.id] ?? "").trim().length} characters
              </p>
            </Card>
          ))}

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex justify-end border-t border-border pt-5">
            <Button
              size="lg"
              className="gap-2"
              disabled={!canSubmit}
              onClick={handleSubmit}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? "Scoring..." : "Submit for evaluation"}
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
