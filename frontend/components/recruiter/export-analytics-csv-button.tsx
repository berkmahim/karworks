"use client";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadAnalyticsCsv } from "@/lib/api"; /** * Triggers a per-job analytics CSV download. The server records the * export in the audit log as `analytics.export.csv`. */
export function ExportAnalyticsCsvButton() {
  const { getToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const onClick = async () => {
    const token = await getToken();
    if (!token) return;
    setLoading(true);
    try {
      await downloadAnalyticsCsv(token);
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
      onClick={onClick}
      disabled={loading}
    >
      {" "}
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Download className="h-4 w-4" />
      )}{" "}
      Export analytics CSV</Button>
  );
}
