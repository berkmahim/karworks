"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Play,
  Send,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  CODING_LANGUAGE_LABELS,
  fetchCodingProblem,
  runCodingSolution,
  submitCodingSolution,
  type CodingLanguage,
  type CodingProblem,
  type RunResult,
} from "@/lib/api";

/**
 * Monaco loads ~3MB of bundle and only works in the browser. Wrapping
 * with `next/dynamic({ ssr: false })` keeps it out of the SSR pass and
 * out of the bundles for every other route in the app.
 */
const MonacoEditor = dynamic(
  () => import("@monaco-editor/react").then((m) => m.default),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    ),
  },
);

/**
 * `/interview/[id]/coding?problemId=...`
 *
 * Phase-A live-coding page. Layout:
 *
 *   ┌─────────────── Header ───────────────────────────────────┐
 *   ├──────────────┬───────────────────────────────────────────┤
 *   │ Problem      │ Editor (Monaco)                          │
 *   │  - title     │   ┌─────────────────────────────────┐    │
 *   │  - difficulty│   │ language selector + run/submit  │    │
 *   │  - markdown  │   ├─────────────────────────────────┤    │
 *   │  - examples  │   │ source editor                   │    │
 *   │  - constraints  └─────────────────────────────────┘    │
 *   │              ├───────────────────────────────────────────┤
 *   │              │ Test results panel                       │
 *   │              │   - X / Y passed                         │
 *   │              │   - per-test breakdown                   │
 *   └──────────────┴───────────────────────────────────────────┘
 *
 * The voice agent panel will dock into the header in Phase C; for now
 * the candidate codes solo and the voice session runs in another tab.
 */
export default function CodingInterviewPage() {
  const params = useParams();
  const search = useSearchParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);
  const problemId = search.get("problemId") ?? "";
  // When the candidate arrived from a sequential pipeline overview,
  // the previous page passed `?sequentialId=...` so Back actions can
  // route them back where they came from. Null for standalone
  // /interview/[id]/coding navigations (the picker flow).
  const sequentialId = search.get("sequentialId");
  const backDestination = sequentialId
    ? `/interview/sequential/${sequentialId}`
    : "/dashboard";
  const backLabel = sequentialId ? "Back to pipeline" : "Back to dashboard";

  const [problem, setProblem] = useState<CodingProblem | null>(null);
  const [problemError, setProblemError] = useState<string | null>(null);
  const [language, setLanguage] = useState<CodingLanguage>("javascript");
  const [code, setCode] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [lastResultMode, setLastResultMode] = useState<"run" | "submit" | null>(
    null,
  );

  // Pull the problem on mount. The backend gates access by
  // (interviewId, problemId, candidateId) so an invalid pair surfaces a
  // clear error rather than a silent empty state.
  useEffect(() => {
    if (!isLoaded || !problemId) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      const result = await fetchCodingProblem(problemId, interviewId, token);
      if (cancelled) return;
      if (!result) {
        setProblemError(
          "We couldn't load this problem. Either it isn't part of your interview or the backend is offline.",
        );
        return;
      }
      setProblem(result);
      // Pre-fill the editor with the language's starter code (or a
      // sensible empty string if the language hasn't been authored for
      // this problem yet).
      const starter = result.starterCode[language] ?? "";
      setCode(starter);
    })();
    return () => {
      cancelled = true;
    };
    // language is intentionally not in the dep list — switching language
    // mid-session has its own handler so we don't blow away the candidate's
    // current code on every effect re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, problemId, interviewId, getToken]);

  // Switching language pre-fills the new starter ONLY if the editor still
  // contains the prior starter (or is empty). Once the candidate has
  // typed anything custom, we leave their code alone — they can wipe it
  // themselves if they want a fresh start.
  const handleLanguageChange = useCallback(
    (next: CodingLanguage) => {
      if (!problem) {
        setLanguage(next);
        return;
      }
      const currentStarter = problem.starterCode[language] ?? "";
      const nextStarter = problem.starterCode[next] ?? "";
      const isUntouched =
        code.trim() === currentStarter.trim() || code.trim() === "";
      setLanguage(next);
      if (isUntouched) setCode(nextStarter);
    },
    [problem, language, code],
  );

  const runHandler = async (mode: "run" | "submit") => {
    if (!problem) return;
    const setBusy = mode === "run" ? setRunning : setSubmitting;
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const fn = mode === "run" ? runCodingSolution : submitCodingSolution;
      const result = await fn(
        interviewId,
        { problemId: problem.id, language, code },
        token,
      );
      setLastResult(result);
      setLastResultMode(mode);
    } catch (err) {
      setLastResult({
        submissionId: "error",
        passedCount: 0,
        totalCount: 0,
        totalRuntimeMs: 0,
        totalMemoryKb: null,
        topLevelError: {
          kind: "internal_error",
          message: err instanceof Error ? err.message : "Unknown error",
        },
        perTest: [],
      });
      setLastResultMode(mode);
    } finally {
      setBusy(false);
    }
  };

  // Languages available for this problem = the keys in starterCode. We
  // don't expose a language until the problem author has written
  // starter code for it, since the harness varies by language.
  const availableLanguages = useMemo(() => {
    if (!problem) return Object.keys(CODING_LANGUAGE_LABELS) as CodingLanguage[];
    return (Object.keys(problem.starterCode) as CodingLanguage[]).filter(
      (l) => problem.starterCode[l],
    );
  }, [problem]);

  if (problemError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 text-slate-100">
        <div className="max-w-md text-center flex flex-col gap-4">
          <AlertTriangle className="h-10 w-10 text-amber-400 mx-auto" />
          <p className="text-sm text-slate-300">{problemError}</p>
          <Button
            variant="outline"
            // Live coding and the voice interview are TWO independent
            // interview types — even though they share an Interview row.
            // Routing back to /interview/[id] would dump the candidate
            // into the ElevenLabs voice room, which is wrong. Default
            // is /dashboard; when this is a sequential coding stage
            // (signaled via ?sequentialId= query param), route back to
            // the pipeline overview instead so the candidate stays in
            // their flow.
            onClick={() => router.push(backDestination)}
          >
            {backLabel}
          </Button>
        </div>
      </div>
    );
  }

  if (!problem) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="flex-shrink-0 border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            // Live coding and the voice interview are TWO independent
            // interview types — even though they share an Interview row.
            // Routing back to /interview/[id] would dump the candidate
            // into the ElevenLabs voice room, which is wrong. Default
            // is /dashboard; sequential coding stages route to the
            // pipeline overview via the ?sequentialId= query param.
            onClick={() => router.push(backDestination)}
            className="gap-1.5 text-slate-400 hover:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="h-5 w-px bg-slate-800" />
          <h1 className="text-base font-semibold">{problem.title}</h1>
          <Badge
            variant="outline"
            className="border-slate-700 text-slate-300 text-[10px] uppercase tracking-wider"
          >
            {problem.difficulty}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={language}
            onValueChange={(v) => handleLanguageChange(v as CodingLanguage)}
          >
            <SelectTrigger className="w-[140px] border-slate-800 bg-slate-900 text-slate-100">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableLanguages.map((l) => (
                <SelectItem key={l} value={l}>
                  {CODING_LANGUAGE_LABELS[l]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => runHandler("run")}
            disabled={running || submitting}
            className="gap-1.5"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Run
          </Button>
          <Button
            size="sm"
            onClick={() => runHandler("submit")}
            disabled={running || submitting}
            className="gap-1.5"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Submit
          </Button>
        </div>
      </header>

      {/* Split body */}
      <div className="flex flex-1 min-h-0">
        {/* Left: problem statement */}
        <aside className="w-[42%] min-w-[360px] max-w-[640px] border-r border-slate-800 overflow-y-auto p-6">
          <ProblemStatement problem={problem} />
        </aside>

        {/* Right: editor + results */}
        <main className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 min-h-0">
            <MonacoEditor
              height="100%"
              language={
                language === "csharp"
                  ? "csharp"
                  : language === "typescript"
                    ? "typescript"
                    : language
              }
              theme="vs-dark"
              value={code}
              onChange={(value) => setCode(value ?? "")}
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                tabSize: 2,
                wordWrap: "on",
                automaticLayout: true,
              }}
            />
          </div>
          <div className="flex-shrink-0 border-t border-slate-800 max-h-[40%] overflow-y-auto bg-slate-900/40">
            <TestResultsPanel
              result={lastResult}
              mode={lastResultMode}
              sequentialId={sequentialId}
              onReturnToPipeline={() => router.push(backDestination)}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Problem statement
// ─────────────────────────────────────────────────────────────────────────────

function ProblemStatement({ problem }: { problem: CodingProblem }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <h2 className="text-xl font-semibold text-slate-100">
            {problem.title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {problem.topics.map((t) => (
            <Badge
              key={t}
              variant="outline"
              className="border-slate-700 bg-slate-900 text-[10px] uppercase tracking-wider text-slate-400"
            >
              {t}
            </Badge>
          ))}
        </div>
      </div>

      {/* Markdown is rendered as plain text here; we'll add a real markdown
          renderer (rehype-react / @next/mdx) when we have problems with
          richer formatting. For Two Sum the description is plain enough that
          newline-paragraph rendering is fine. */}
      <div className="text-sm leading-relaxed text-slate-300 whitespace-pre-wrap">
        {problem.description}
      </div>

      {problem.examples.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Examples
          </h3>
          {problem.examples.map((ex, i) => (
            <Card
              key={i}
              className="border-slate-800 bg-slate-900/40 p-3 text-xs space-y-1.5"
            >
              <div className="font-mono text-slate-200">
                <span className="text-slate-500">Input: </span>
                {ex.input}
              </div>
              <div className="font-mono text-slate-200">
                <span className="text-slate-500">Output: </span>
                {ex.output}
              </div>
              {ex.explanation && (
                <div className="text-slate-400">
                  <span className="text-slate-500">Why: </span>
                  {ex.explanation}
                </div>
              )}
            </Card>
          ))}
        </section>
      )}

      {problem.constraints.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Constraints
          </h3>
          <ul className="text-xs text-slate-400 space-y-1">
            {problem.constraints.map((c, i) => (
              <li key={i} className="font-mono">
                · {c}
              </li>
            ))}
          </ul>
        </section>
      )}

      {problem.hiddenTestCount > 0 && (
        <p className="text-xs text-slate-500">
          {problem.hiddenTestCount} hidden test case
          {problem.hiddenTestCount === 1 ? "" : "s"} will be graded on
          submit.
        </p>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Test results panel
// ─────────────────────────────────────────────────────────────────────────────

function TestResultsPanel({
  result,
  mode,
  sequentialId,
  onReturnToPipeline,
}: {
  result: RunResult | null;
  mode: "run" | "submit" | null;
  /**
   * When the candidate arrived from a sequential pipeline, we surface a
   * "Back to pipeline" CTA after a successful submission so they have
   * clear forward momentum to the next stage (or to view their combined
   * score on the overview).
   */
  sequentialId: string | null;
  onReturnToPipeline: () => void;
}) {
  if (!result) {
    return (
      <div className="px-4 py-6 text-xs text-slate-500">
        Click <span className="font-medium text-slate-400">Run</span> to
        execute against the visible test cases, or{" "}
        <span className="font-medium text-slate-400">Submit</span> for the
        hidden cases too.
      </div>
    );
  }

  if (result.topLevelError) {
    return (
      <div className="p-4 flex items-start gap-3">
        <XCircle className="h-4 w-4 text-red-400 mt-0.5 flex-shrink-0" />
        <div className="flex flex-col gap-1 min-w-0">
          <p className="text-sm font-semibold text-red-400">
            {humaniseErrorKind(result.topLevelError.kind)}
          </p>
          <pre className="text-xs text-slate-300 whitespace-pre-wrap break-all font-mono">
            {result.topLevelError.message}
          </pre>
        </div>
      </div>
    );
  }

  const allPassed = result.passedCount === result.totalCount;

  return (
    <div className="flex flex-col">
      {/* Summary bar */}
      <div
        className={cn(
          "px-4 py-2.5 flex items-center justify-between border-b",
          allPassed
            ? "bg-emerald-500/5 border-emerald-500/20"
            : "bg-amber-500/5 border-amber-500/20",
        )}
      >
        <div className="flex items-center gap-2">
          {allPassed ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 text-amber-400" />
          )}
          <span
            className={cn(
              "text-sm font-semibold",
              allPassed ? "text-emerald-400" : "text-amber-400",
            )}
          >
            {result.passedCount} / {result.totalCount} passed
          </span>
          <span className="text-xs text-slate-500">
            · {mode === "submit" ? "Final submission" : "Run (visible only)"}
          </span>
        </div>
        <span className="text-xs text-slate-500">
          {result.totalRuntimeMs} ms
          {result.totalMemoryKb !== null
            ? ` · ${(result.totalMemoryKb / 1024).toFixed(1)} MB`
            : ""}
        </span>
      </div>

      {/* Sequential pipeline progression hint — only after a Submit so the
          candidate isn't tempted to skip ahead without locking in. */}
      {mode === "submit" && sequentialId && (
        <div className="border-b border-slate-800 bg-primary/5 px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-300">
            Your submission is locked in. Head back to see your combined
            score and review your stages.
          </span>
          <button
            type="button"
            onClick={onReturnToPipeline}
            className="flex-shrink-0 rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/15"
          >
            Back to pipeline →
          </button>
        </div>
      )}

      {/* Per-test rows */}
      <ul className="divide-y divide-slate-800">
        {result.perTest.map((t) => (
          <li
            key={t.testId}
            className={cn(
              "px-4 py-2.5 flex items-start gap-3 text-xs",
              t.passed ? "" : "bg-red-500/5",
            )}
          >
            {t.passed ? (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-400 flex-shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 mt-0.5 text-red-400 flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-200">
                  Test {t.ordinal}
                </span>
                {t.isHidden ? (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                    <EyeOff className="h-2.5 w-2.5" />
                    Hidden
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                    <Eye className="h-2.5 w-2.5" />
                    Visible
                  </span>
                )}
                <span className="text-slate-600">· {t.runtimeMs} ms</span>
              </div>
              {!t.passed && (
                <div className="mt-1 font-mono text-slate-400 space-y-0.5">
                  {t.error && (
                    <div className="text-red-300 whitespace-pre-wrap">
                      {t.error}
                    </div>
                  )}
                  {t.expected !== null && (
                    <div>
                      <span className="text-slate-500">expected: </span>
                      {t.expected}
                    </div>
                  )}
                  {t.actual !== null && (
                    <div>
                      <span className="text-slate-500">got:      </span>
                      {t.actual}
                    </div>
                  )}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function humaniseErrorKind(kind: RunResult["topLevelError"] extends infer T
  ? T extends { kind: infer K }
    ? K
    : never
  : never): string {
  switch (kind) {
    case "compile_error":
      return "Compile error";
    case "time_limit":
      return "Time limit exceeded";
    case "runtime_error":
      return "Runtime error";
    case "harness_error":
      return "Test harness error";
    case "internal_error":
    default:
      return "Internal error";
  }
}
