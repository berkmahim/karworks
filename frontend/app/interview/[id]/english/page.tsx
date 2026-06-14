"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { ArrowLeft, Languages, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  fetchInterviewById,
  fetchEnglishMcqQuestions,
  submitEnglishMcqAttempt,
  type EnglishMcqQuestion,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export default function EnglishAssessmentPage() {
  const params = useParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();
  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);

  const [questions, setQuestions] = useState<EnglishMcqQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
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
        const session = await fetchInterviewById(interviewId, token);
        if (!session?.hasConversation) {
          router.replace(`/interview/${interviewId}`);
          return;
        }
        const loaded = await fetchEnglishMcqQuestions(interviewId, token);
        if (!cancelled) setQuestions(loaded);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load questions",
          );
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
    return (
      questions.length > 0 &&
      !submitting &&
      questions.every((question) => answers[question.id] !== undefined)
    );
  }, [answers, questions, submitting]);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      await submitEnglishMcqAttempt(
        interviewId,
        token,
        questions.map((question) => ({
          questionId: question.id,
          selectedIndex: answers[question.id] ?? -1,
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

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground md:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <Button variant="ghost" className="gap-2" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        <Card className="border-border bg-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Badge variant="outline" className="mb-4 rounded-sm">
                English Proficiency
              </Badge>
              <h1 className="text-2xl font-semibold tracking-tight">
                Technical English check
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                Answer every question. The final scorecard combines written
                accuracy with the shared interview-evaluation rubric and returns
                a CEFR estimate.
              </p>
            </div>
            <Languages className="h-7 w-7 shrink-0 text-muted-foreground" />
          </div>
        </Card>

        {questions.map((question, index) => (
          <Card key={question.id} className="border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Question {index + 1}
                </p>
                <h2 className="mt-2 text-base font-semibold">
                  {question.prompt}
                </h2>
              </div>
              {question.skill && (
                <Badge variant="outline" className="rounded-sm">
                  {question.skill}
                </Badge>
              )}
            </div>
            <div className="grid gap-2">
              {question.options.map((option, optionIndex) => {
                const selected = answers[question.id] === optionIndex;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() =>
                      setAnswers((current) => ({
                        ...current,
                        [question.id]: optionIndex,
                      }))
                    }
                    className={cn(
                      "rounded-sm border px-3 py-3 text-left text-sm transition-colors",
                      selected
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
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
            {submitting ? "Scoring..." : "Submit answers"}
          </Button>
        </div>
      </div>
    </main>
  );
}
