"use client";
import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  Clock3,
  Mic2,
} from "lucide-react"; /** * Dashboard CTA that routes the candidate to the dedicated Start * Interview page at `/start`, where they pick a category and configure * the relevant options before the session is created. Mirrors the * "Start Interview" entry in the sidebar so both surfaces land in the * same place. */
export function StartInterviewButton() {
  return (
    <Link
      href="/start"
      className="group relative flex min-h-[142px] flex-col justify-between overflow-hidden rounded-sm border border-primary/35 bg-primary/10 p-5 transition hover:border-primary/60 hover:bg-primary/[0.14]"
    >
      {" "}
      <div className="relative flex items-start justify-between gap-4">
        {" "}
        <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-primary/25 bg-primary/15 text-primary">
          {" "}
          <BrainCircuit className="h-5 w-5" />{" "}
        </div>{" "}
        <ArrowRight className="h-4 w-4 text-primary opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" />{" "}
      </div>{" "}
      <div className="relative">
        {" "}
        <p className="text-base font-semibold text-foreground">
          {" "}
          Start AI interview{" "}
        </p>{" "}
        <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
          {" "}
          Choose topic, difficulty, and interview mode before creating the
          session.{" "}
        </p>{" "}
        <div className="mt-4 flex flex-wrap gap-2 text-[10px] font-medium uppercase tracking-wider text-primary">
          {" "}
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-1">
            {" "}
            <Mic2 className="h-3 w-3" /> Voice{" "}
          </span>{" "}
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-2 py-1">
            {" "}
            <Clock3 className="h-3 w-3" /> 5-30 min{" "}
          </span>{" "}
        </div>{" "}
      </div>{" "}
    </Link>
  );
}
