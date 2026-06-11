"use client";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadRecruiterCandidatePdf } from "@/lib/api"; /** * Downloads the server-rendered branded recruiter scorecard PDF. */
export function PrintScorecardButton({
  sequentialInterviewId,
}: {
  sequentialInterviewId: string;
}) {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const download = async () => {
    const token = await getToken();
    if (!token) return;
    setLoading(true);
    try {
      await downloadRecruiterCandidatePdf(token, sequentialInterviewId);
    } finally {
      setLoading(false);
    }
  };
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-2 print:hidden"
      onClick={download}
      disabled={loading}
      title="Download a branded PDF scorecard"
    >
      {" "}
      <Download className="h-4 w-4" />{" "}
      {loading ? "Preparing..." : "Export PDF"}</Button>
  );
}
