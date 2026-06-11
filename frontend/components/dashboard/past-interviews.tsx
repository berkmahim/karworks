import Link from "next/link";
import { ArrowRight, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { InterviewListItem, InterviewStatus } from "@/lib/api";
import { DeleteInterviewButton } from "./delete-interview-button"; /** * PastInterviews — real-data replacement for the skeleton placeholders that * used to occupy this slot. Renders one card per session, linking completed * ones to the scorecard and greying out pending/failed ones. */
export function PastInterviews({
  interviews,
}: {
  interviews: InterviewListItem[];
}) {
  if (interviews.length === 0) {
    return (
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {" "}
        No interviews yet — start your first one above.{" "}
      </p>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {" "}
      {interviews.map((i) => (
        <InterviewCard key={i.id} interview={i} />
      ))}{" "}
    </div>
  );
}
function InterviewCard({ interview }: { interview: InterviewListItem }) {
  const created = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  // Only completed+evaluated sessions are clickable — nothing useful to show
  // for a pending one yet.
  const isClickable = interview.hasEvaluation;
  const inner = (
    <Card
      className={`bg-card border-border transition-colors ${isClickable ? "hover:border-primary/40" : "opacity-80"}`}
    >
      {" "}
      <CardContent className="pt-5 flex flex-col gap-4">
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <StatusBadge
            status={interview.status}
            hasEvaluation={interview.hasEvaluation}
          />{" "}
          <span className="text-xs text-muted-foreground">{created}</span>{" "}
        </div>{" "}
        {interview.hasEvaluation ? (
          <div className="grid grid-cols-3 gap-2 text-center">
            {" "}
            <ScoreCell label="CV" value={interview.cvScore} />{" "}
            <ScoreCell label="Interview" value={interview.interviewScore} />{" "}
            <ScoreCell
              label="Overall"
              value={interview.overallScore}
              emphasised
            />{" "}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {" "}
            {interview.status === "PENDING" ||
            interview.status === "IN_PROGRESS"
              ? "Interview not finished — no scorecard yet."
              : "No scorecard available for this session."}{" "}
          </p>
        )}{" "}
        <div className="flex items-center justify-between gap-1 text-xs font-medium">
          {" "}
          {/* Delete is only offered for unfinished interviews. Completed ones are part of the candidate's permanent history (and feed the global average) — the backend would 400 anyway. */}{" "}
          {!isClickable &&
          (interview.status === "PENDING" ||
            interview.status === "IN_PROGRESS") ? (
            <DeleteInterviewButton interviewId={interview.id} />
          ) : (
            <span />
          )}{" "}
          {isClickable && (
            <span className="ml-auto flex items-center gap-1 text-primary">
              {" "}
              View scorecard <ArrowRight className="h-3 w-3" />{" "}
            </span>
          )}{" "}
        </div>{" "}
      </CardContent>{" "}
    </Card>
  );
  if (isClickable) {
    return (
      <Link href={`/interview/${interview.id}/results`} className="block">
        {" "}
        {inner}{" "}
      </Link>
    );
  }
  return inner;
}
function StatusBadge({
  status,
  hasEvaluation,
}: {
  status: InterviewStatus;
  hasEvaluation: boolean;
}) {
  if (hasEvaluation) {
    return (
      <Badge className="gap-1 border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
        {" "}
        <CheckCircle2 className="h-3 w-3" /> Evaluated{" "}
      </Badge>
    );
  }
  if (status === "PENDING" || status === "IN_PROGRESS") {
    return (
      <Badge className="gap-1 border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
        {" "}
        <Clock className="h-3 w-3" /> In progress{" "}
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300">
      {" "}
      <AlertCircle className="h-3 w-3" /> {status}{" "}
    </Badge>
  );
}
function ScoreCell({
  label,
  value,
  emphasised = false,
}: {
  label: string;
  value?: number | null;
  emphasised?: boolean;
}) {
  const color =
    value == null
      ? "text-muted-foreground"
      : value >= 80
        ? "text-emerald-600 dark:text-emerald-400"
        : value >= 60
          ? "text-zinc-600 dark:text-zinc-400"
          : value >= 40
            ? "text-amber-600 dark:text-amber-400"
            : "text-red-600 dark:text-red-400";
  return (
    <div className="flex flex-col gap-0.5">
      {" "}
      <span
        className={`tabular-nums font-semibold ${emphasised ? "text-2xl" : "text-xl"} ${color}`}
      >
        {" "}
        {value ?? "—"}{" "}
      </span>{" "}
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {" "}
        {label}{" "}
      </span>{" "}
    </div>
  );
}
