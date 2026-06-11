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
import { InfoHint } from "@/components/ui/info-hint";
import { InterviewRow } from "@/components/interviews/interview-row";
export default async function InterviewHistoryPage() {
  const { getToken } = await auth();
  const token = await getToken();
  const interviews = token ? await fetchInterviews(token) : [];
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <div>
        {" "}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Interview History
        </h1>{" "}
        <p className="text-sm text-muted-foreground mt-1">
          {" "}
          All your past interview sessions and their evaluation scores.{" "}
        </p>{" "}
      </div>{" "}
      {interviews.length === 0 ? (
        <DataEmptyState
          title="No interviews yet"
          description="Start your first one from the dashboard to populate this history table."
        />
      ) : (
        <DataPanel>
          {" "}
          <DataPanelHeader>
            {" "}
            <DataPanelTitle
              eyebrow="History"
              title="All interviews"
              description="A complete timeline of your sessions and evaluation scores."
              hint="Every interview you've started, newest first. Evaluated rows are clickable and open the full scorecard."
            />{" "}
            <DataMetric
              label="Rows"
              value={interviews.length}
              hint="Total number of interview sessions in your history."
            />{" "}
          </DataPanelHeader>{" "}
          <Table>
            
            <TableHeader>
              
              <TableRow className="hover:bg-transparent">
                
                <TableHead>Date</TableHead>
                <TableHead>
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Status{" "}
                    <InfoHint content="Evaluated = scored and ready to review. In progress = not yet finished. Other states mean evaluation failed or is pending." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead className="text-center">
                  {" "}
                  <span className="inline-flex items-center justify-center gap-1">
                    {" "}
                    CV{" "}
                    <InfoHint content="Score (0–100) from analyzing your uploaded CV against the target role, if a CV was provided." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead className="text-center">
                  {" "}
                  <span className="inline-flex items-center justify-center gap-1">
                    {" "}
                    Interview{" "}
                    <InfoHint content="Score (0–100) for your performance during the interview conversation itself." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead className="text-center">
                  {" "}
                  <span className="inline-flex items-center justify-center gap-1">
                    {" "}
                    Overall{" "}
                    <InfoHint content="The combined final score (0–100) that blends your CV and interview performance." />{" "}
                  </span>{" "}
                </TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              
              {interviews.map((interview) => (
                <InterviewRow key={interview.id} interview={interview} />
              ))}
            </TableBody>
          </Table>{" "}
        </DataPanel>
      )}{" "}
    </div>
  );
}
