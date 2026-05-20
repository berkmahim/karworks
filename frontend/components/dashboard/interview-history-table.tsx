import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  DISCIPLINE_LABELS,
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  SPECIALIZATION_LABELS,
  type InterviewListItem,
  type InterviewStatus,
} from "@/lib/api";
import { DeleteInterviewButton } from "./delete-interview-button";

/**
 * The dashboard cell shows the most specific label available — specialization
 * if set, else the discipline, else the category. Non-TECHNICAL interviews
 * (live coding / HR) have null discipline + specialization, so we surface the
 * category label so the row is never blank. A bare "Frontend" still reads as
 * "Frontend" because GENERAL_FRONTEND's label collapses to "General Frontend"
 * which is fine in a tiny cell.
 */
function topicCellLabel(interview: InterviewListItem): string {
  if (interview.specialization) {
    return SPECIALIZATION_LABELS[interview.specialization];
  }
  if (interview.discipline) {
    return DISCIPLINE_LABELS[interview.discipline];
  }
  if (interview.category) {
    return INTERVIEW_CATEGORY_LABELS[interview.category];
  }
  return "—";
}

/**
 * Full history table for the dashboard. Sorted newest-first by the backend.
 * Evaluated rows link to the scorecard; pending/failed rows render inline.
 */
export function InterviewHistoryTable({
  interviews,
}: {
  interviews: InterviewListItem[];
}) {
  if (interviews.length === 0) {
    return (
      <Card className="bg-card border-border p-8 text-center text-sm text-muted-foreground">
        No interviews yet. Start one to see your history here.
      </Card>
    );
  }

  return (
    <Card className="bg-card border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <Th>Date</Th>
              <Th>Topic</Th>
              <Th>Level</Th>
              <Th>Status</Th>
              <Th align="right">CV</Th>
              <Th align="right">Interview</Th>
              <Th align="right">Overall</Th>
              <Th align="right" className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {interviews.map((interview) => (
              <Row key={interview.id} interview={interview} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Row({ interview }: { interview: InterviewListItem }) {
  const created = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <tr
      className={
        interview.hasEvaluation ? "transition-colors hover:bg-muted/40" : ""
      }
    >
      <Td className="text-muted-foreground">{created}</Td>
      <Td>{topicCellLabel(interview)}</Td>
      <Td>
        {interview.difficulty
          ? INTERVIEW_DIFFICULTY_LABELS[interview.difficulty]
          : "—"}
      </Td>
      <Td>
        <StatusBadge
          status={interview.status}
          hasEvaluation={interview.hasEvaluation}
        />
      </Td>
      <Td align="right">
        <Score value={interview.cvScore} />
      </Td>
      <Td align="right">
        <Score value={interview.interviewScore} />
      </Td>
      <Td align="right">
        <Score value={interview.overallScore} bold />
      </Td>
      <Td align="right">
        {interview.hasEvaluation ? (
          <Link
            href={`/interview/${interview.id}/results`}
            className="inline-flex items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            aria-label="View scorecard"
          >
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : interview.status === "PENDING" ||
          interview.status === "IN_PROGRESS" ? (
          // Unfinished row — give the candidate a clear way back in
          // (Resume), and a way out (Delete). Routes by category since
          // LIVE_CODING uses the editor page, not the voice room.
          <div className="flex items-center justify-end gap-3">
            <Link
              href={
                interview.category === "LIVE_CODING"
                  ? `/interview/${interview.id}/coding`
                  : `/interview/${interview.id}`
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              aria-label="Resume interview"
            >
              Resume
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <DeleteInterviewButton interviewId={interview.id} />
          </div>
        ) : null}
      </Td>
    </tr>
  );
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
      <Badge className="gap-1 border border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3" /> Evaluated
      </Badge>
    );
  }
  if (status === "PENDING" || status === "IN_PROGRESS") {
    return (
      <Badge className="gap-1 border border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-600 dark:text-amber-400">
        <Clock className="h-3 w-3" /> In progress
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 border border-red-500/30 bg-red-500/10 text-[10px] text-red-600 dark:text-red-400">
      <AlertCircle className="h-3 w-3" /> {status}
    </Badge>
  );
}

function Score({
  value,
  bold = false,
}: {
  value?: number | null;
  bold?: boolean;
}) {
  const color =
    value == null
      ? "text-muted-foreground"
      : value >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : value >= 60
      ? "text-blue-600 dark:text-blue-400"
      : value >= 40
      ? "text-amber-600 dark:text-amber-400"
      : "text-red-600 dark:text-red-400";

  return (
    <span
      className={`tabular-nums ${bold ? "font-bold" : "font-medium"} ${color}`}
    >
      {value ?? "—"}
    </span>
  );
}

function Th({
  children,
  align = "left",
  className = "",
}: {
  children?: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <th
      className={`px-4 py-2.5 font-medium ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  align = "left",
  className = "",
}: {
  children?: React.ReactNode;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <td
      className={`px-4 py-3 ${
        align === "right" ? "text-right" : "text-left"
      } ${className}`}
    >
      {children}
    </td>
  );
}
