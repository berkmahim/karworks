import { auth } from "@clerk/nextjs/server";
import { fetchInterviews } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Mic } from "lucide-react";
import { InterviewRow } from "@/components/interviews/interview-row";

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
