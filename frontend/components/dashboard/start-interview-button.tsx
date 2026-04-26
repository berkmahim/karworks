"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { BrainCircuit } from "lucide-react";

/**
 * Dashboard CTA that routes the candidate to the pre-interview picker at
 * `/interview/new`, where they choose topic + difficulty before the session
 * is actually created.
 */
export function StartInterviewButton() {
  return (
    <div className="flex flex-col items-start gap-2 self-start sm:self-auto">
      <Button asChild size="lg" className="gap-2">
        <Link href="/interview/new">
          <BrainCircuit className="h-4 w-4" />
          Start AI Interview
        </Link>
      </Button>
    </div>
  );
}
