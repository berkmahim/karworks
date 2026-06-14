import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  DataEmptyState,
  DataMetric,
  DataPanel,
  DataPanelHeader,
  DataPanelTitle,
  ScoreToken,
} from "@/components/ui/data-display";
import { InfoHint } from "@/components/ui/info-hint";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

function resumeHref(interview: InterviewListItem): string {
  if (interview.category === "LIVE_CODING")
    return `/interview/${interview.id}/coding`;
  if (interview.category === "AI_USAGE")
    return `/interview/${interview.id}/ai-usage`;
  if (interview.category === "ENGLISH_PROFICIENCY") {
    return `/interview/${interview.id}`;
  }
  return `/interview/${interview.id}`;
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
      <DataEmptyState
        title="No interview history yet"
        description="Start an interview to build a timeline of evaluated sessions and scorecards."
      />
    );
  }
  const scoredInterviews = interviews.filter(
    (interview) => interview.hasEvaluation && interview.overallScore != null,
  );
  const evaluatedCount = scoredInterviews.length;
  const averageOverall =
    evaluatedCount > 0
      ? Math.round(
          scoredInterviews.reduce(
            (sum, interview) => sum + (interview.overallScore ?? 0),
            0,
          ) / evaluatedCount,
        )
      : null;

  return (
    <DataPanel>
      <DataPanelHeader>
        <DataPanelTitle
          eyebrow="History"
          title="Interview scorecards"
          description="Every session, status, and score in one consistent table pattern."
          hint="A complete log of your interview sessions, newest first. Evaluated rows open a full scorecard; unfinished rows let you resume or delete them."
        />
        <div className="grid grid-cols-2 gap-2">
          <DataMetric
            label="Rows"
            value={interviews.length}
            hint="Total number of interview sessions in your history, including unfinished ones."
          />
          <DataMetric
            label="Average"
            value={averageOverall ?? "—"}
            hint="The mean overall score across your evaluated interviews."
            tone={
              averageOverall == null
                ? "default"
                : averageOverall >= 80
                  ? "success"
                  : averageOverall >= 60
                    ? "primary"
                    : averageOverall >= 40
                      ? "warning"
                      : "danger"
            }
          />
        </div>
      </DataPanelHeader>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Date</TableHead>
            <TableHead>
              <span className="inline-flex items-center gap-1">
                Topic
                <InfoHint content="The role focus of the session — its specialization, discipline, or interview category." />
              </span>
            </TableHead>
            <TableHead>
              <span className="inline-flex items-center gap-1">
                Level
                <InfoHint content="The difficulty the interview was run at, e.g. Junior, Mid, Senior, or Staff." />
              </span>
            </TableHead>
            <TableHead>
              <span className="inline-flex items-center gap-1">
                Status
                <InfoHint content="Evaluated = scored and ready to review. In progress = not yet finished. Other states mean evaluation failed or is pending." />
              </span>
            </TableHead>
            <TableHead className="text-right">
              <span className="inline-flex items-center justify-end gap-1">
                CV
                <InfoHint
                  content="Score (0–100) from analyzing your uploaded CV against the target role, if a CV was provided."
                  side="left"
                />
              </span>
            </TableHead>
            <TableHead className="text-right">
              <span className="inline-flex items-center justify-end gap-1">
                Interview
                <InfoHint
                  content="Score (0–100) for your performance during the interview conversation itself."
                  side="left"
                />
              </span>
            </TableHead>
            <TableHead className="text-right">
              <span className="inline-flex items-center justify-end gap-1">
                Overall
                <InfoHint
                  content="The combined final score (0–100) that blends your CV and interview performance."
                  side="left"
                />
              </span>
            </TableHead>
            <TableHead className="w-12 text-right">Open</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {interviews.map((interview) => (
            <Row key={interview.id} interview={interview} />
          ))}
        </TableBody>
      </Table>
    </DataPanel>
  );
}

function Row({ interview }: { interview: InterviewListItem }) {
  const created = new Date(interview.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <TableRow
      className={
        interview.hasEvaluation ? "group" : "group bg-amber-400/[0.025]"
      }
    >
      <TableCell className="text-muted-foreground">{created}</TableCell>
      <TableCell className="font-medium">{topicCellLabel(interview)}</TableCell>
      <TableCell className="text-muted-foreground">
        {interview.difficulty
          ? INTERVIEW_DIFFICULTY_LABELS[interview.difficulty]
          : "—"}
      </TableCell>
      <TableCell>
        <StatusBadge
          status={interview.status}
          hasEvaluation={interview.hasEvaluation}
        />
      </TableCell>
      <TableCell className="text-right">
        <ScoreToken value={interview.cvScore} />
      </TableCell>
      <TableCell className="text-right">
        <ScoreToken value={interview.interviewScore} />
      </TableCell>
      <TableCell className="text-right">
        <ScoreToken value={interview.overallScore} strong />
      </TableCell>
      <TableCell className="text-right">
        {interview.hasEvaluation ? (
          <Link
            href={`/interview/${interview.id}/results`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted/40 text-muted-foreground transition-colors hover:border-primary/30 hover:bg-primary/10 hover:text-primary"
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
              href={resumeHref(interview)}
              className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
              aria-label="Resume interview"
            >
              Resume
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <DeleteInterviewButton interviewId={interview.id} />
          </div>
        ) : null}
      </TableCell>
    </TableRow>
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
      <Badge className="gap-1 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[10px] text-success">
        <CheckCircle2 className="h-3 w-3" /> Evaluated
      </Badge>
    );
  }
  if (status === "PENDING" || status === "IN_PROGRESS") {
    return (
      <Badge className="gap-1 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-1 text-[10px] text-warning">
        <Clock className="h-3 w-3" /> In progress
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 rounded-full border border-danger/30 bg-danger/10 px-2.5 py-1 text-[10px] text-danger">
      <AlertCircle className="h-3 w-3" /> {status}
    </Badge>
  );
}
