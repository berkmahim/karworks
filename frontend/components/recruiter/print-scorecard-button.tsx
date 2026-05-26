"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Opens the browser print dialog for recruiter scorecards. The global print
 * stylesheet strips app chrome, so recruiters can save the current scorecard as
 * a PDF without adding a server-side rendering dependency.
 */
export function PrintScorecardButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="gap-2 print:hidden"
      onClick={() => window.print()}
      title="Open the print dialog and choose Save as PDF"
    >
      <Download className="h-4 w-4" />
      Export PDF
    </Button>
  );
}
