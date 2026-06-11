"use client";
import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button"; /** * Copies a job posting's candidate "magic link" to the clipboard. The link * routes to the public apply landing (`/interview/sequential/setup?jobId=...`), * which a recruiter pastes into emails / LinkedIn / job boards. The origin is * read at click time so the link is correct in any environment. */
export function CopyLinkButton({ jobId }: { jobId: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    const url = `${window.location.origin}/interview/sequential/setup?jobId=${jobId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. insecure context) — fall back to a prompt.
      window.prompt("Copy this interview link:", url);
    }
  };
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleCopy}
      className="gap-1.5"
    >
      {" "}
      {copied ? (
        <>
          {" "}
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />{" "}
          Copied{" "}
        </>
      ) : (
        <>
          {" "}
          <Link2 className="h-3.5 w-3.5" /> Copy link{" "}
        </>
      )}</Button>
  );
}
