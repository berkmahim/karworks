"use client";

import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import type { InterviewListItem } from "@/lib/api";

function scoreColor(v: number | null | undefined): string {
  if (v == null) return "text-muted-foreground";
  if (v >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (v >= 60) return "text-blue-600 dark:text-blue-400";
  if (v >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

/**
 * One row in the interview history table. Whole row is clickable when an
 * evaluation exists.
 *
 * Why a router.push instead of `<Link>`? Wrapping `<TableRow>` (renders
 * `<tr>`) inside `<Link>` (renders `<a>`) yields `<a><tr>...` — invalid
 * HTML and a hydration error. `display: contents` made it look fine but
 * React still flags it. The native-link alternative (an `<a>` per cell or
 * an absolutely-positioned overlay link) breaks layout in tables, so we
 * navigate imperatively and prefetch on hover/focus to keep the same
 * perceived perf as `<Link>`.
 */
export function InterviewRow({ interview }: { interview: InterviewListItem }) {
  const router = useRouter();
  const href = `/interview/${interview.id}/results`;
  const clickable = interview.hasEvaluation;

  const date = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const statusBadge = interview.hasEvaluation ? (
    <Badge className="gap-1 border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 className="h-3 w-3" /> Evaluated
    </Badge>
  ) : interview.status === "PENDING" || interview.status === "IN_PROGRESS" ? (
    <Badge className="gap-1 border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400">
      <Clock className="h-3 w-3" /> In progress
    </Badge>
  ) : (
    <Badge className="gap-1 border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400">
      <AlertCircle className="h-3 w-3" /> {interview.status}
    </Badge>
  );

  const navigate = () => {
    if (clickable) router.push(href);
  };

  const prefetch = () => {
    if (clickable) router.prefetch(href);
  };

  return (
    <TableRow
      className={`border-border ${
        clickable
          ? "cursor-pointer hover:bg-muted/50 focus-visible:bg-muted/50 outline-none"
          : ""
      }`}
      role={clickable ? "link" : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-label={
        clickable ? `View results for interview from ${date}` : undefined
      }
      onClick={navigate}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      onKeyDown={(e) => {
        if (!clickable) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate();
        }
      }}
    >
      <TableCell className="text-sm text-foreground">{date}</TableCell>
      <TableCell>{statusBadge}</TableCell>
      <TableCell
        className={`text-center font-semibold tabular-nums ${scoreColor(interview.cvScore)}`}
      >
        {interview.cvScore ?? "—"}
      </TableCell>
      <TableCell
        className={`text-center font-semibold tabular-nums ${scoreColor(interview.interviewScore)}`}
      >
        {interview.interviewScore ?? "—"}
      </TableCell>
      <TableCell
        className={`text-center font-semibold tabular-nums ${scoreColor(interview.overallScore)}`}
      >
        {interview.overallScore ?? "—"}
      </TableCell>
      <TableCell className="text-right">
        {clickable && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
      </TableCell>
    </TableRow>
  );
}
