"use client";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadRecruiterCandidatesPdf } from "@/lib/api"; /** * Downloads a branded multi-candidate scorecard PDF for the current posting. */
export function ExportCandidatesPdfButton({ jobId }: { jobId: string }) {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const download = async () => {
    const token = await getToken();
    if (!token) return;
    setLoading(true);
    try {
      await downloadRecruiterCandidatesPdf(token, {
        jobId,
        filename: `karworks-${jobId}-scorecards.pdf`,
      });
    } finally {
      setLoading(false);
    }
  };
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-2"
      onClick={download}
      disabled={loading}
    >
      {" "}
      <Download className="h-4 w-4" />{" "}
      {loading ? "Preparing..." : "Export all PDF"}</Button>
  );
}
