import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { fetchInterviews, type InterviewListItem } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowRight,
  Mic,
} from "lucide-react";

function scoreColor(v: number | null | undefined): string {
  if (v == null) return "text-muted-foreground";
  if (v >= 80) return "text-emerald-600 dark:text-emerald-400";
  if (v >= 60) return "text-blue-600 dark:text-blue-400";
  if (v >= 40) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

export default async function InterviewHistoryPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const interviews = token ? await fetchInterviews(token) : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Interview History</h1>
        <p className="text-sm text-muted-foreground mt-1">
          All your past interview sessions and their evaluation scores.
        </p>
      </div>

      {interviews.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="pt-8 pb-8 flex flex-col items-center gap-3 text-center">
            <Mic className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No interviews yet. Start your first one from the dashboard.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-card border-border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground">Date</TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
                <TableHead className="text-muted-foreground text-center">CV</TableHead>
                <TableHead className="text-muted-foreground text-center">Interview</TableHead>
                <TableHead className="text-muted-foreground text-center">Overall</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {interviews.map((interview) => (
                <InterviewRow key={interview.id} interview={interview} />
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function InterviewRow({ interview }: { interview: InterviewListItem }) {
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

  const row = (
    <TableRow className={`border-border ${interview.hasEvaluation ? "hover:bg-muted/50 cursor-pointer" : ""}`}>
      <TableCell className="text-sm text-foreground">{date}</TableCell>
      <TableCell>{statusBadge}</TableCell>
      <TableCell className={`text-center font-semibold tabular-nums ${scoreColor(interview.cvScore)}`}>
        {interview.cvScore ?? "—"}
      </TableCell>
      <TableCell className={`text-center font-semibold tabular-nums ${scoreColor(interview.interviewScore)}`}>
        {interview.interviewScore ?? "—"}
      </TableCell>
      <TableCell className={`text-center font-semibold tabular-nums ${scoreColor(interview.overallScore)}`}>
        {interview.overallScore ?? "—"}
      </TableCell>
      <TableCell className="text-right">
        {interview.hasEvaluation && (
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        )}
      </TableCell>
    </TableRow>
  );

  if (interview.hasEvaluation) {
    return (
      <Link href={`/interview/${interview.id}/results`} className="contents">
        {row}
      </Link>
    );
  }
  return row;
}
