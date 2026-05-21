import { auth } from "@clerk/nextjs/server";
import { fetchInterviews } from "@/lib/api";
import {
  DataEmptyState,
  DataMetric,
  DataPanel,
  DataPanelHeader,
  DataPanelTitle,
} from "@/components/ui/data-display";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
        <DataEmptyState
          title="No interviews yet"
          description="Start your first one from the dashboard to populate this history table."
        />
      ) : (
        <DataPanel>
          <DataPanelHeader>
            <DataPanelTitle
              eyebrow="History"
              title="All interviews"
              description="A complete timeline of your sessions and evaluation scores."
            />
            <DataMetric label="Rows" value={interviews.length} />
          </DataPanelHeader>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-center">CV</TableHead>
                <TableHead className="text-center">Interview</TableHead>
                <TableHead className="text-center">Overall</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {interviews.map((interview) => (
                <InterviewRow key={interview.id} interview={interview} />
              ))}
            </TableBody>
          </Table>
        </DataPanel>
      )}
    </div>
  );
}
