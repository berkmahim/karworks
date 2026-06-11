"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  CheckCircle2,
  Lightbulb,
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
  fetchInterviewById,
  requestCodingHint,
  runCodingSolution,
  submitCodingSolution,
  type CodingBehaviorEvent,
  type CodingHint,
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
  // `?problemId=` is the explicit form (entry-picker passes it, sequential
  // overview passes it). When missing, we fall back to resolving from the
  // Interview row's selectedProblemIds[0] in the effect below — that lets a
  // URL like /interview/[id]/coding (no query) work for any interview that
  // has a problem assigned, instead of crashing on the visible `!problemId`
  // early-return.
  const problemIdParam = search.get("problemId");
  const [resolvedProblemId, setResolvedProblemId] = useState<string | null>(
    problemIdParam,
  );
  const problemId = resolvedProblemId ?? "";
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
  // `?lang=` (set by the Live Coding setup screen) pre-selects the editor
  // language. Any missing or unsupported value falls back to javascript.
  const langParam = search.get("lang");
  const supportedLanguageSlugs = Object.keys(CODING_LANGUAGE_LABELS);
  const initialLanguage: CodingLanguage = supportedLanguageSlugs.includes(
    langParam ?? "",
  )
    ? (langParam as CodingLanguage)
    : "javascript";
  const [language, setLanguage] = useState<CodingLanguage>(initialLanguage);
  const [code, setCode] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [lastResultMode, setLastResultMode] = useState<"run" | "submit" | null>(
    null,
  );

  // ── Multi-problem coding (S3.5) ─────────────────────────────────────
  // For sessions where the plan-generator assigned multiple problems,
  // the candidate progresses through them one at a time. We cache the
  // full list of `selectedProblemIds` from the interview row so we
  // can show "Problem 2 of 3" and a "Next problem" button after
  // submit.
  const [allProblemIds, setAllProblemIds] = useState<string[]>([]);

  // ── Hint button (S2.3) ──────────────────────────────────────────────
  // Hints are persisted server-side (CodingHint table), counted, and
  // surfaced both inline ("Hint 2") and on the post-submit results
  // page. They do NOT automatically penalise the score in v1 — that's
  // a Phase D recruiter-driven decision. The candidate sees the count
  // and content so they know what's tracked.
  const [hints, setHints] = useState<CodingHint[]>([]);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);

  // ── Auto-save (S2.2) ────────────────────────────────────────────────
  // localStorage-keyed by (interviewId, problemId, language). Saves on
  // every keystroke (debounced), restores on mount if a draft exists
  // that's newer than the starter code. Two intentional design choices:
  //   - Client-only: no backend round-trip per keystroke.
  //   - Per-language: switching language doesn't clobber the prior
  //     language's draft. Candidate can flip back without losing work.
  const draftKey = problem
    ? `karworks:coding-draft:${interviewId}:${problem.id}:${language}`
    : null;
  const draftSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Mirror of the latest unsaved draft, kept so the unmount-only flush
  // effect can persist the candidate's final keystrokes. The debounced
  // auto-save effect below clears its timer on every re-run, so
  // without this a candidate who navigates away inside the 500ms
  // debounce window would lose their last edits. Reset to `null` once
  // the debounced write has actually landed (nothing left to flush).
  const pendingDraft = useRef<{ key: string; code: string } | null>(null);

  // "Saved" affordance for the auto-save flow. `idle` = no write has
  // happened yet (initial mount, before the starter even lands).
  // `saving` = debounce window is open. `saved` = the latest edit has
  // been persisted to localStorage.
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">(
    "idle",
  );

  // Tracks whether the candidate has run their code since the last edit.
  // Used by the Submit button to warn before locking in untested code —
  // the most common own-goal we see in live sessions.
  const [hasRunSinceEdit, setHasRunSinceEdit] = useState(false);

  // ── Behaviour events (S3.7) ─────────────────────────────────────────
  // We collect paste + window-blur events for the session and ship them
  // with each run/submit. Use a ref (not state) so updates don't
  // trigger renders — the events are write-only from the page's
  // perspective; only the submission flow reads them.
  const behaviorEvents = useRef<CodingBehaviorEvent[]>([]);
  const blurStartAt = useRef<number | null>(null);

  // Pull the problem on mount. Two paths:
  //   1. Explicit `?problemId=` query param (picker / sequential overview) →
  //      use it directly.
  //   2. No query param → resolve from Interview.selectedProblemIds[0] via
  //      `fetchInterviewById`. Lets the URL `/interview/[id]/coding` work
  //      bare-bones for any interview that already has a problem assigned,
  //      which makes Phase B's auto-assignment more resilient (no need to
  //      stuff the id into the URL everywhere).
  //
  // The backend still gates access by (interviewId, problemId, candidateId)
  // so an invalid pair surfaces a clear error rather than a silent empty
  // state.
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;

      // Resolve problemId if we don't have one yet + cache the full
      // selectedProblemIds list for multi-problem progression.
      let effectiveProblemId = resolvedProblemId;
      // Always fetch the session so we know whether this interview has
      // 1 problem or several. Doing it conditionally (only when
      // problemId is missing) would mean the multi-problem "Next" hint
      // wouldn't show on a direct ?problemId= URL.
      const session = await fetchInterviewById(interviewId, token);
      if (cancelled) return;
      if (
        session?.selectedProblemIds &&
        session.selectedProblemIds.length > 0
      ) {
        setAllProblemIds(session.selectedProblemIds);
      }
      if (!effectiveProblemId) {
        const fromSession = session?.selectedProblemIds?.[0];
        if (!fromSession) {
          setProblemError(
            "No coding problem is assigned to this interview yet. " +
              "If you came here from the dashboard, go back and click " +
              "Start coding first.",
          );
          return;
        }
        effectiveProblemId = fromSession;
        setResolvedProblemId(fromSession);
      }

      const result = await fetchCodingProblem(
        effectiveProblemId,
        interviewId,
        token,
      );
      if (cancelled) return;
      if (!result) {
        setProblemError(
          "We couldn't load this problem. Either it isn't part of your interview or the backend is offline.",
        );
        return;
      }
      setProblem(result);
      // Pre-fill the editor with the language's starter code OR a
      // localStorage draft if one exists for (interview, problem,
      // language). Drafts are saved on every keystroke; restoring on
      // mount means a network drop or accidental tab-close doesn't
      // wipe the candidate's in-progress work.
      const draftLookupKey = `karworks:coding-draft:${interviewId}:${result.id}:${language}`;
      let initialCode = result.starterCode[language] ?? "";
      try {
        const saved = window.localStorage.getItem(draftLookupKey);
        if (saved && saved.length > 0) {
          initialCode = saved;
        }
      } catch {
        // localStorage can throw in private-browsing mode or if the
        // user has disabled storage. Fall back to starter code —
        // worst case we don't auto-restore, candidate types again.
      }
      const starter = initialCode;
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

  // ── Auto-save effect (S2.2) ─────────────────────────────────────────
  // Debounce code writes to localStorage by 500ms. Without the
  // debounce, every keystroke triggers a sync write, which is fine for
  // small files but starts to feel laggy past ~5KB. 500ms is short
  // enough that the candidate effectively never loses more than half a
  // sentence of typing.
  useEffect(() => {
    if (!draftKey) return;
    // Record the pending write so the unmount flush can pick it up if
    // the debounce timer never gets a chance to fire.
    pendingDraft.current = { key: draftKey, code };
    setSaveStatus("saving");
    if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    draftSaveTimer.current = setTimeout(() => {
      try {
        window.localStorage.setItem(draftKey, code);
        // Written — nothing left for the unmount flush to do.
        pendingDraft.current = null;
        setSaveStatus("saved");
      } catch {
        // Storage quota or private mode — silently drop. The candidate
        // doesn't lose their in-memory code; they only lose
        // restorability after a refresh, which is rare and acceptable.
      }
    }, 500);
    return () => {
      if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
    };
  }, [draftKey, code]);

  // Flush a pending draft on unmount. The debounced effect above
  // clears its timer on every re-run, so a candidate who leaves
  // within the 500ms debounce window (back button, tab close,
  // advancing to the next problem) would otherwise lose their final
  // keystrokes. Empty dep list → the cleanup runs once, on unmount.
  useEffect(() => {
    return () => {
      const pending = pendingDraft.current;
      if (!pending) return;
      try {
        window.localStorage.setItem(pending.key, pending.code);
      } catch {
        // Same private-mode / quota best-effort as the debounced save.
      }
    };
  }, []);

  // ── Behaviour-event capture (S3.7) ──────────────────────────────────
  // Two event sources:
  //   - `paste` on the window. Monaco's own paste event is harder to
  //     hook reliably across versions; the window-level listener is
  //     fired before Monaco processes it, so we get the raw clipboard
  //     length.
  //   - `blur`/`focus` on the window. We record start-of-blur and
  //     compute durationMs on the matching focus.
  //   - `visibilitychange` on the document. Captures tab switches that
  //     some browsers don't report as a normal blur/focus pair.
  //
  // No PII captured — chars is a COUNT, not the pasted content. The
  // recruiter dashboard sees "242 chars pasted at T+8s" not the code
  // itself.
  useEffect(() => {
    if (!problem) return;

    const onPaste = (e: ClipboardEvent) => {
      // Only count when the editor actually has focus — paste into the
      // browser's URL bar or a different field shouldn't be recorded.
      const target = e.target as HTMLElement | null;
      const inEditor =
        !!target?.closest?.(".monaco-editor") ||
        !!document.activeElement?.closest?.(".monaco-editor");
      if (!inEditor) return;
      const text = e.clipboardData?.getData("text") ?? "";
      if (text.length === 0) return;
      behaviorEvents.current.push({
        type: "paste",
        at: Date.now(),
        chars: text.length,
        language,
      });
    };

    const onBlur = () => {
      blurStartAt.current = Date.now();
    };
    const onFocus = () => {
      if (blurStartAt.current === null) return;
      const durationMs = Date.now() - blurStartAt.current;
      blurStartAt.current = null;
      // Ignore micro-blurs (<500ms) — they're usually just focus
      // bouncing between elements (editor → dropdown → editor) and
      // would generate noise without signal.
      if (durationMs < 500) return;
      behaviorEvents.current.push({
        type: "blur",
        at: Date.now(),
        durationMs,
        language,
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState !== "hidden") return;
      behaviorEvents.current.push({
        type: "tabswitch",
        at: Date.now(),
        language,
      });
    };

    window.addEventListener("paste", onPaste);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [problem, language]);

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

  const handleHintRequest = async () => {
    if (!problem) return;
    setHintError(null);
    setHintLoading(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const hint = await requestCodingHint(
        interviewId,
        { problemId: problem.id, language, code },
        token,
      );
      // Append to in-page state so the candidate can re-read prior
      // hints + the new one without leaving the editor.
      setHints((prev) => [...prev, hint]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Hint request failed";
      setHintError(msg);
    } finally {
      setHintLoading(false);
    }
  };

  const runHandler = async (mode: "run" | "submit") => {
    if (!problem) return;
    const setBusy = mode === "run" ? setRunning : setSubmitting;
    setBusy(true);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const fn = mode === "run" ? runCodingSolution : submitCodingSolution;
      // Snapshot the behaviour events that accumulated since the last
      // submission, ship them with this one, then reset. The backend
      // persists each submission's events independently — we don't
      // need a cumulative-history JSON blob.
      const eventsSnapshot = behaviorEvents.current.slice();
      behaviorEvents.current = [];
      const result = await fn(
        interviewId,
        {
          problemId: problem.id,
          language,
          code,
          behaviorEvents: eventsSnapshot,
        },
        token,
      );
      setLastResult(result);
      setLastResultMode(mode);
      // The candidate just got real feedback on their current code —
      // suppress the "you haven't run this" Submit warning until they
      // edit again.
      setHasRunSinceEdit(true);

      // On a successful FINAL submission, clear the draft — the
      // candidate's work is now permanently captured in
      // CodingSubmission, so localStorage is no longer needed and
      // hanging on to it would mean a future visit to this URL
      // pre-fills the editor with the last-submit code instead of
      // the starter, which is confusing.
      if (mode === "submit" && draftKey) {
        // Cancel any pending debounced save and clear the flush ref so
        // the unmount flush can't resurrect the draft we're
        // intentionally removing here.
        if (draftSaveTimer.current) clearTimeout(draftSaveTimer.current);
        pendingDraft.current = null;
        try {
          window.localStorage.removeItem(draftKey);
        } catch {
          // Same private-mode safety as above.
        }
      }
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
    if (!problem)
      return Object.keys(CODING_LANGUAGE_LABELS) as CodingLanguage[];
    return (Object.keys(problem.starterCode) as CodingLanguage[]).filter(
      (l) => problem.starterCode[l],
    );
  }, [problem]);

  if (problemError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4 text-foreground">
        <div className="max-w-md text-center flex flex-col gap-4">
          <AlertTriangle className="h-10 w-10 text-amber-600 dark:text-amber-400 mx-auto" />
          <p className="text-sm text-muted-foreground">{problemError}</p>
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
      <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
      <header className="flex flex-shrink-0 flex-col gap-3 border-b border-border px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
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
            className="min-h-11 gap-1.5 text-muted-foreground hover:text-foreground"
            aria-label={backLabel}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="h-5 w-px bg-muted" />
          <h1 className="min-w-0 max-w-full truncate text-base font-semibold">
            {problem.title}
          </h1>
          <Badge
            variant="outline"
            className="border-border text-muted-foreground text-[10px] uppercase tracking-wider"
          >
            {problem.difficulty}
          </Badge>
          {/* Multi-problem progress pill — only shown when the
              session has 2+ problems assigned. Tells the candidate
              "you're solving 1 of 2" so they pace themselves. */}
          {allProblemIds.length > 1 && (
            <Badge
              variant="outline"
              className="border-primary/40 bg-primary/10 text-primary text-[10px] uppercase tracking-wider"
            >
              Problem {Math.max(1, allProblemIds.indexOf(problem.id) + 1)} of{" "}
              {allProblemIds.length}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-100 sm:hidden">
            Live coding is best on desktop. You can continue here, but the
            editor works better on a larger screen.
          </div>
          {/* Auto-save affordance. Hidden until the first write so the
              header isn't cluttered before the candidate has typed. */}
          {saveStatus !== "idle" && (
            <span
              className="text-[10px] text-muted-foreground tabular-nums"
              aria-live="polite"
            >
              {saveStatus === "saving" ? "Saving…" : "Saved"}
            </span>
          )}
          <Select
            value={language}
            onValueChange={(v) => handleLanguageChange(v as CodingLanguage)}
          >
            <SelectTrigger className="min-h-11 w-[140px] border-border bg-card text-foreground">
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
          {/* Hint button — calls Gemini for a single calibrated nudge.
              Recorded server-side; not a score penalty in v1 but the
              candidate sees the count so they know what's tracked. */}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleHintRequest}
            disabled={hintLoading || running || submitting}
            className="min-h-11 gap-1.5 text-muted-foreground hover:text-amber-700 dark:text-amber-300"
            title="Ask the AI for a one-sentence nudge — recorded for transparency"
          >
            {hintLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Lightbulb className="h-3.5 w-3.5" />
            )}
            Hint
            {hints.length > 0 && (
              <span className="ml-0.5 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                {hints.length}
              </span>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => runHandler("run")}
            disabled={running || submitting}
            className="min-h-11 gap-1.5"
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
            onClick={() => {
              // Nudge the candidate when they're about to lock in code
              // they haven't tested. A single confirm is less intrusive
              // than blocking the button and easy to dismiss when the
              // candidate genuinely doesn't need to run (e.g. a trivial
              // one-liner). hasRunSinceEdit was true after their last
              // run; any edit since then flips it back to false.
              if (!hasRunSinceEdit) {
                const ok = window.confirm(
                  "You haven't run your code since the last edit. Submitting locks it in — continue anyway?",
                );
                if (!ok) return;
              }
              runHandler("submit");
            }}
            disabled={running || submitting}
            className="min-h-11 gap-1.5"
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
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left: problem statement */}
        <aside className="max-h-[42vh] overflow-y-auto border-b border-border p-4 lg:max-h-none lg:w-[42%] lg:min-w-[360px] lg:max-w-[640px] lg:border-b-0 lg:border-r lg:p-6">
          <ProblemStatement problem={problem} />
          {/* Hint history — appears below the problem statement once
              the candidate has asked for at least one hint. Sits in
              the LEFT pane (with the problem text) rather than the
              editor pane so it stays visible while the candidate
              codes; folding it into the editor pane would push test
              results down. */}
          {(hints.length > 0 || hintError) && (
            <section className="mt-6 flex flex-col gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5" />
                Hints used ({hints.length})
              </h3>
              <ul className="flex flex-col gap-2">
                {hints.map((h) => (
                  <li
                    key={h.hintNumber}
                    className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs"
                  >
                    <div className="font-semibold text-amber-700 dark:text-amber-300 mb-0.5">
                      Hint {h.hintNumber}
                    </div>
                    <div className="text-foreground leading-relaxed">
                      {h.content}
                    </div>
                  </li>
                ))}
              </ul>
              {hintError && (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {hintError}
                </p>
              )}
            </section>
          )}
        </aside>

        {/* Right: editor + results */}
        <section className="flex min-h-[70vh] flex-1 flex-col lg:min-h-0">
          <div className="min-h-[420px] flex-1 lg:min-h-0">
            <MonacoEditor
              height="100%"
              language={monacoLanguage(language)}
              theme="vs-dark"
              value={code}
              onChange={(value) => {
                setCode(value ?? "");
                // Any edit invalidates the "you ran this code already"
                // signal — the next Submit will re-prompt.
                setHasRunSinceEdit(false);
              }}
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
          <div className="flex-shrink-0 border-t border-border max-h-[40%] overflow-y-auto bg-card">
            <TestResultsPanel
              result={lastResult}
              mode={lastResultMode}
              sequentialId={sequentialId}
              onReturnToPipeline={() => router.push(backDestination)}
              nextProblemId={(() => {
                if (!problem || allProblemIds.length <= 1) return null;
                const currentIdx = allProblemIds.indexOf(problem.id);
                if (
                  currentIdx === -1 ||
                  currentIdx === allProblemIds.length - 1
                ) {
                  return null;
                }
                return allProblemIds[currentIdx + 1];
              })()}
              onNextProblem={(nextId) => {
                // Preserve the sequentialId query so the candidate
                // doesn't lose pipeline context when moving between
                // problems in a sequential coding stage. We push a
                // new URL (rather than calling fetch directly) so
                // the page's load effect re-runs cleanly with fresh
                // starter code / draft / behaviour-event state.
                const url = new URL(window.location.href);
                url.searchParams.set("problemId", nextId);
                router.push(url.pathname + url.search);
                // Also clear the in-memory problem so the load
                // effect's idempotency check doesn't short-circuit.
                setResolvedProblemId(nextId);
                setProblem(null);
                setLastResult(null);
                setLastResultMode(null);
              }}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

function monacoLanguage(language: CodingLanguage): string {
  if (language === "cpp") return "cpp";
  if (language === "csharp") return "csharp";
  return language;
}

// ─────────────────────────────────────────────────────────────────────────────
// Problem statement
// ─────────────────────────────────────────────────────────────────────────────

function ProblemStatement({ problem }: { problem: CodingProblem }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <h2 className="text-xl font-semibold text-foreground">
            {problem.title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {problem.topics.map((t) => (
            <Badge
              key={t}
              variant="outline"
              className="border-border bg-card text-[10px] uppercase tracking-wider text-muted-foreground"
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
      <div className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
        {problem.description}
      </div>

      {problem.examples.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Examples
          </h3>
          {problem.examples.map((ex, i) => (
            <Card
              key={i}
              className="border-border bg-card p-3 text-xs space-y-1.5"
            >
              <div className="font-mono text-foreground">
                <span className="text-muted-foreground">Input: </span>
                {ex.input}
              </div>
              <div className="font-mono text-foreground">
                <span className="text-muted-foreground">Output: </span>
                {ex.output}
              </div>
              {ex.explanation && (
                <div className="text-muted-foreground">
                  <span className="text-muted-foreground">Why: </span>
                  {ex.explanation}
                </div>
              )}
            </Card>
          ))}
        </section>
      )}

      {problem.constraints.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Constraints
          </h3>
          <ul className="text-xs text-muted-foreground space-y-1">
            {problem.constraints.map((c, i) => (
              <li key={i} className="font-mono">
                · {c}
              </li>
            ))}
          </ul>
        </section>
      )}

      {problem.hiddenTestCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {problem.hiddenTestCount} hidden test case
          {problem.hiddenTestCount === 1 ? "" : "s"} will be graded on submit.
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
  nextProblemId,
  onNextProblem,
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
  /**
   * Multi-problem progression. When the current session has more
   * problems assigned, this is the id of the NEXT one — the panel
   * surfaces a "Next problem" CTA after a successful Submit.
   */
  nextProblemId: string | null;
  onNextProblem: (nextProblemId: string) => void;
}) {
  if (!result) {
    return (
      <div className="px-4 py-6 text-xs text-muted-foreground">
        Click <span className="font-medium text-muted-foreground">Run</span> to
        execute against the visible test cases, or{" "}
        <span className="font-medium text-muted-foreground">Submit</span> for
        the hidden cases too.
      </div>
    );
  }

  if (result.topLevelError) {
    return (
      <div className="p-4 flex items-start gap-3">
        <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
        <div className="flex flex-col gap-1 min-w-0">
          <p className="text-sm font-semibold text-red-600 dark:text-red-400">
            {humaniseErrorKind(result.topLevelError.kind)}
          </p>
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap break-all font-mono">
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
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <XCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          )}
          <span
            className={cn(
              "text-sm font-semibold",
              allPassed
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-600 dark:text-amber-400",
            )}
          >
            {result.passedCount} / {result.totalCount} passed
          </span>
          <span className="text-xs text-muted-foreground">
            · {mode === "submit" ? "Final submission" : "Run (visible only)"}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          {result.totalRuntimeMs} ms
          {result.totalMemoryKb !== null
            ? ` · ${(result.totalMemoryKb / 1024).toFixed(1)} MB`
            : ""}
        </span>
      </div>

      {/* Detailed-review CTA — surfaces after every Submit, regardless
          of how the candidate did. Routes to the new /coding/results
          page which shows the AI code review + full breakdown. We
          don't auto-redirect on submit because the candidate's first
          instinct after Submit is to scan the test-results panel
          inline; ripping them to a new page would feel jarring. */}
      {mode === "submit" && (
        <div className="border-b border-border bg-primary/5 px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Want a deeper look? View the AI code review for this submission.
          </span>
          <button
            type="button"
            onClick={() => {
              const url = new URL(window.location.href);
              url.pathname = url.pathname.replace(
                /\/coding\/?$/,
                "/coding/results",
              );
              // Keep ?problemId and ?sequentialId so the results
              // page can route back the same way.
              window.location.href = url.toString();
            }}
            className="flex-shrink-0 rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/15"
          >
            View AI code review →
          </button>
        </div>
      )}

      {/* Multi-problem progression hint — only after a Submit, only
          when there's actually a next problem. Takes precedence over
          the pipeline hint below because we want the candidate
          finishing the current SESSION's problems before bouncing
          back to the sequential overview. */}
      {mode === "submit" && nextProblemId && (
        <div className="border-b border-border bg-primary/5 px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Submission locked in. Ready for the next problem in this session?
          </span>
          <button
            type="button"
            onClick={() => onNextProblem(nextProblemId)}
            className="flex-shrink-0 rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/15"
          >
            Next problem →
          </button>
        </div>
      )}

      {/* Sequential pipeline progression hint — only after a Submit so
          the candidate isn't tempted to skip ahead without locking in.
          Suppressed when there's a next problem in THIS session, since
          the candidate should finish the session's problems first. */}
      {mode === "submit" && sequentialId && !nextProblemId && (
        <div className="border-b border-border bg-primary/5 px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            Your submission is locked in. Head back to see your combined score
            and review your stages.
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
      <ul className="divide-y divide-border">
        {result.perTest.map((t) => (
          <li
            key={t.testId}
            className={cn(
              "px-4 py-2.5 flex items-start gap-3 text-xs",
              t.passed ? "" : "bg-red-500/5",
            )}
          >
            {t.passed ? (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
            ) : (
              <XCircle className="h-3.5 w-3.5 mt-0.5 text-red-600 dark:text-red-400 flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">
                  Test {t.ordinal}
                </span>
                {t.isHidden ? (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <EyeOff className="h-2.5 w-2.5" />
                    Hidden
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    <Eye className="h-2.5 w-2.5" />
                    Visible
                  </span>
                )}
                <span className="text-muted-foreground">
                  · {t.runtimeMs} ms
                </span>
              </div>
              {!t.passed && (
                <div className="mt-1 font-mono text-muted-foreground space-y-0.5">
                  {t.error && (
                    <div className="text-red-700 dark:text-red-300 whitespace-pre-wrap">
                      {t.error}
                    </div>
                  )}
                  {t.expected !== null && (
                    <div>
                      <span className="text-muted-foreground">expected: </span>
                      {t.expected}
                    </div>
                  )}
                  {t.actual !== null && (
                    <div>
                      <span className="text-muted-foreground">got: </span>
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

function humaniseErrorKind(
  kind: RunResult["topLevelError"] extends infer T
    ? T extends { kind: infer K }
      ? K
      : never
    : never,
): string {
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
