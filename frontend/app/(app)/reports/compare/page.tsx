"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  MinusCircle,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  fetchSequentialInterview,
  fetchSequentialInterviews,
  INTERVIEW_DIFFICULTY_LABELS,
  type SequentialInterviewSession,
  type SequentialInterviewSummary,
} from "@/lib/api";

/**
 * `/reports/compare?a=<seqA>&b=<seqB>` — side-by-side comparison of
 * two sequential interview pipelines.
 *
 * Designed for the "I did this 6 months ago, where am I now?" moment.
 * Three columns:
 *   - LEFT:   Pipeline A's stage scores + headline
 *   - MIDDLE: Delta between the two (the value of this page)
 *   - RIGHT:  Pipeline B's stage scores + headline
 *
 * Both pipelines are loaded client-side; no new comparison endpoint
 * is needed. A more elaborate version would call Gemini for a
 * narrative growth summary, but that's a separate feature — this
 * page sticks to the numbers.
 *
 * Inputs:
 *   - Query params `?a=` and `?b=`: pre-fill the dropdowns. Direct-
 *     link friendly so candidates can share their progress.
 *   - Dropdowns: pick any two of the candidate's flows.
 *
 * Edge: comparing two IN_PROGRESS or one IN_PROGRESS + one COMPLETED
 * flow is allowed — the page shows nulls for unscored stages instead
 * of fake zeros (same rule as the dashboard average).
 */
export default function CompareSequentialsPage() {
  const search = useSearchParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();

  const [list, setList] = useState<SequentialInterviewSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [a, setA] = useState<string>(search.get("a") ?? "");
  const [b, setB] = useState<string>(search.get("b") ?? "");
  const [sessionA, setSessionA] = useState<SequentialInterviewSession | null>(
    null,
  );
  const [sessionB, setSessionB] = useState<SequentialInterviewSession | null>(
    null,
  );
  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);

  // Load the dropdown options once.
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) {
        setListLoading(false);
        return;
      }
      const rows = await fetchSequentialInterviews(token);
      if (cancelled) return;
      setList(rows);
      setListLoading(false);
      // If neither query param is set, pre-pick the two newest
      // completed flows as a sensible default.
      if (!a && !b) {
        const completed = rows.filter((r) => r.status === "COMPLETED");
        if (completed.length >= 2) {
          setA(completed[0].id);
          setB(completed[1].id);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // We intentionally ignore the (a, b) dependency here — they're
    // user inputs, not signals to re-fetch the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, getToken]);

  // Load full data for each selected sequential.
  const loadSession = useCallback(
    async (
      id: string,
      setter: (s: SequentialInterviewSession | null) => void,
      busy: (b: boolean) => void,
    ) => {
      if (!id) {
        setter(null);
        return;
      }
      busy(true);
      try {
        const token = await getToken();
        if (!token) return;
        const result = await fetchSequentialInterview(id, token);
        setter(result);
      } finally {
        busy(false);
      }
    },
    [getToken],
  );

  useEffect(() => {
    void loadSession(a, setSessionA, setLoadingA);
  }, [a, loadSession]);
  useEffect(() => {
    void loadSession(b, setSessionB, setLoadingB);
  }, [b, loadSession]);

  // Sync URL with current selection so the page is shareable.
  useEffect(() => {
    if (!a && !b) return;
    const url = new URL(window.location.href);
    if (a) url.searchParams.set("a", a);
    else url.searchParams.delete("a");
    if (b) url.searchParams.set("b", b);
    else url.searchParams.delete("b");
    // Replace not push — we don't want every dropdown change to add
    // a history entry.
    window.history.replaceState({}, "", url.toString());
  }, [a, b]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const labelFor = (s: SequentialInterviewSummary) =>
    `${INTERVIEW_DIFFICULTY_LABELS[s.difficulty]} · ${formatDate(s.createdAt)}${
      s.status === "COMPLETED" ? "" : ` (${s.status.toLowerCase()})`
    }`;

  // Build the comparison rows. Each row is { label, scoreA, scoreB }.
  // Centralised so the render below stays declarative.
  const rows = useMemo(() => {
    if (!sessionA || !sessionB) return [];
    return [
      {
        label: "Combined",
        scoreA: sessionA.combinedScore,
        scoreB: sessionB.combinedScore,
        emphasised: true,
      },
      {
        label: "Technical interview",
        scoreA: sessionA.stages.technical.score,
        scoreB: sessionB.stages.technical.score,
      },
      {
        label: "Live coding",
        scoreA: sessionA.stages.coding.score,
        scoreB: sessionB.stages.coding.score,
      },
    ];
  }, [sessionA, sessionB]);

  return (
    <div className="flex flex-col gap-6">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div>
        <Badge variant="outline" className="mb-2">
          Side-by-side comparison
        </Badge>
        <h1 className="text-2xl font-semibold tracking-tight">
          Compare two interview pipelines
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pick two sequential flows to see your delta on each stage.
          Useful for tracking growth over time.
        </p>
      </div>

      {/* Picker — two dropdowns */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Pipeline A
            <InfoHint content="The first interview pipeline to compare — shown on the left. Typically your earlier or baseline attempt." />
          </label>
          <Select value={a} onValueChange={setA} disabled={listLoading}>
            <SelectTrigger>
              <SelectValue
                placeholder={
                  listLoading ? "Loading…" : "Choose a pipeline"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {list.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {labelFor(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
            Pipeline B
            <InfoHint content="The second interview pipeline to compare — shown on the right. The delta in the middle is B minus A, so positive means you improved." />
          </label>
          <Select value={b} onValueChange={setB} disabled={listLoading}>
            <SelectTrigger>
              <SelectValue
                placeholder={
                  listLoading ? "Loading…" : "Choose another pipeline"
                }
              />
            </SelectTrigger>
            <SelectContent>
              {list.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {labelFor(s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {!a || !b ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {list.length < 2
            ? "You need at least two sequential pipelines to compare. Run another to unlock this view."
            : "Pick two pipelines above to see the comparison."}
        </Card>
      ) : loadingA || loadingB ? (
        <Card className="p-8 flex items-center justify-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Loading…</span>
        </Card>
      ) : sessionA && sessionB ? (
        <>
          {/* Header row — pipeline metadata */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <PipelineHeader
              session={sessionA}
              label="Pipeline A"
              onOpen={() => router.push(`/interview/sequential/${sessionA.id}`)}
            />
            <PipelineHeader
              session={sessionB}
              label="Pipeline B"
              onOpen={() => router.push(`/interview/sequential/${sessionB.id}`)}
            />
          </div>

          {/* Score rows */}
          <Card className="p-0 overflow-hidden">
            {rows.map((r, i) => (
              <ScoreRow
                key={r.label}
                label={r.label}
                a={r.scoreA}
                b={r.scoreB}
                emphasised={r.emphasised}
                isLast={i === rows.length - 1}
              />
            ))}
          </Card>
        </>
      ) : (
        <Card className="p-8 text-center text-sm text-amber-500">
          Could not load one or both pipelines. They may have been
          deleted or you may not own them.
        </Card>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function PipelineHeader({
  session,
  label,
  onOpen,
}: {
  session: SequentialInterviewSession;
  label: string;
  onOpen: () => void;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <button
          onClick={onOpen}
          className="text-xs text-primary hover:underline inline-flex items-center gap-1"
        >
          Open <ArrowRight className="h-3 w-3" />
        </button>
      </div>
      <p className="text-sm font-semibold text-foreground">
        {INTERVIEW_DIFFICULTY_LABELS[session.difficulty]} · {session.status}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Started {new Date(session.createdAt).toLocaleDateString()}
        {session.completedAt
          ? ` · Completed ${new Date(session.completedAt).toLocaleDateString()}`
          : ""}
      </p>
    </Card>
  );
}

function ScoreRow({
  label,
  a,
  b,
  emphasised = false,
  isLast,
}: {
  label: string;
  a: number | null;
  b: number | null;
  emphasised?: boolean;
  isLast: boolean;
}) {
  // Delta only meaningful when both stages are scored — match the
  // "no zero padding" contract from earlier work.
  const delta = a !== null && b !== null ? b - a : null;

  return (
    <div
      className={cn(
        "grid grid-cols-3 items-center gap-4 p-4",
        !isLast && "border-b",
        emphasised && "bg-primary/5",
      )}
    >
      <ScoreCell label={label} value={a} emphasised={emphasised} side="left" />
      <DeltaCell delta={delta} />
      <ScoreCell label={label} value={b} emphasised={emphasised} side="right" />
    </div>
  );
}

function ScoreCell({
  label,
  value,
  emphasised,
  side,
}: {
  label: string;
  value: number | null;
  emphasised?: boolean;
  side: "left" | "right";
}) {
  const colour =
    value === null
      ? "text-muted-foreground"
      : value >= 80
        ? "text-emerald-500"
        : value >= 60
          ? "text-blue-500"
          : value >= 40
            ? "text-amber-500"
            : "text-red-500";
  return (
    <div className={cn(side === "right" ? "text-right" : "text-left")}>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div
        className={cn(
          "tabular-nums font-bold",
          emphasised ? "text-3xl" : "text-2xl",
          colour,
        )}
      >
        {value ?? "—"}
        {value !== null && (
          <span className="ml-1 text-xs text-muted-foreground font-normal">
            / 100
          </span>
        )}
      </div>
    </div>
  );
}

function DeltaCell({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <div className="text-center text-muted-foreground flex flex-col items-center gap-1">
        <MinusCircle className="h-4 w-4" />
        <span className="text-[10px] uppercase tracking-wider">No data</span>
      </div>
    );
  }
  if (delta === 0) {
    return (
      <div className="text-center text-muted-foreground flex flex-col items-center gap-1">
        <span className="text-2xl tabular-nums font-bold">±0</span>
        <span className="text-[10px] uppercase tracking-wider">No change</span>
      </div>
    );
  }
  const positive = delta > 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <div
      className={cn(
        "text-center flex flex-col items-center gap-1",
        positive ? "text-emerald-500" : "text-rose-500",
      )}
    >
      <Icon className="h-4 w-4" />
      <span className="text-2xl tabular-nums font-bold">
        {positive ? "+" : ""}
        {delta}
      </span>
      <span className="text-[10px] uppercase tracking-wider">
        {positive ? "Improvement" : "Drop"}
      </span>
    </div>
  );
}
