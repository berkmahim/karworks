import Link from "next/link";
import { UserCog, FileUp, FileSearch, Mic, Trophy, Check } from "lucide-react";
import type { UserProfile, InterviewListItem, GlobalReport } from "@/lib/api";
interface ProcessTrackerProps {
  profile: UserProfile | null;
  interviews: InterviewListItem[];
  globalReport: GlobalReport | null;
}
interface Step {
  key: string;
  label: string;
  icon: React.ReactNode;
  done: boolean;
  href: string;
  sublabel: string;
}
export function ProcessTracker({
  profile,
  interviews,
  globalReport,
}: ProcessTrackerProps) {
  const profileComplete = !!(
    profile?.targetRole && (profile.techStack?.length ?? 0) > 0
  );
  const hasResume = !!profile?.hasResume;
  const hasEvaluation = interviews.some((i) => i.hasEvaluation);
  const hasGlobalReport = !!globalReport;
  const steps: Step[] = [
    {
      key: "profile",
      label: "Complete Profile",
      sublabel: profileComplete ? "Done" : "Tell us who you are",
      icon: <UserCog className="h-4 w-4" />,
      done: profileComplete,
      href: "/profile/setup",
    },
    {
      key: "cv",
      label: "Upload CV",
      sublabel: hasResume ? "On file" : "PDF resume",
      icon: <FileUp className="h-4 w-4" />,
      done: hasResume,
      href: "/profile/setup",
    },
    {
      key: "cv-review",
      label: "CV Review",
      sublabel: hasResume ? "Available" : "Upload CV first",
      icon: <FileSearch className="h-4 w-4" />,
      done: hasResume,
      href: hasResume ? "/reports/global" : "/profile/setup",
    },
    {
      key: "interview",
      label: "Take Interview",
      sublabel: hasEvaluation
        ? `${interviews.filter((i) => i.hasEvaluation).length} completed`
        : "Start your first",
      icon: <Mic className="h-4 w-4" />,
      done: hasEvaluation,
      href: "/dashboard",
    },
    {
      key: "report",
      label: "Career Report",
      sublabel: hasGlobalReport ? "Ready" : "Complete interview first",
      icon: <Trophy className="h-4 w-4" />,
      done: hasGlobalReport,
      href: hasEvaluation ? "/reports/global" : "/dashboard",
    },
  ];
  const completedCount = steps.filter((s) => s.done).length;
  return (
    <div className="rounded-sm border border-border bg-card p-5">
      {" "}
      <div className="flex items-center justify-between mb-4">
        {" "}
        <h3 className="text-sm font-semibold text-foreground">
          Your Journey
        </h3>{" "}
        <span className="text-xs text-muted-foreground">
          {" "}
          {completedCount}/{steps.length} steps complete{" "}
        </span>{" "}
      </div>{" "}
      {/* Progress bar */}{" "}
      <div className="h-1.5 w-full rounded-full bg-muted mb-5">
        {" "}
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${(completedCount / steps.length) * 100}%` }}
        />{" "}
      </div>{" "}
      {/* Steps */}{" "}
      <div className="flex items-start justify-between gap-1">
        {" "}
        {steps.map((step, i) => {
          const isActive = !step.done && (i === 0 || steps[i - 1].done);
          return (
            <Link
              key={step.key}
              href={step.href}
              className={`group flex flex-col items-center gap-2 flex-1 min-w-0 text-center transition-all ${step.done ? "opacity-100" : isActive ? "opacity-100" : "opacity-40"}`}
            >
              {" "}
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${step.done ? "border-primary bg-primary text-primary-foreground" : isActive ? "border-primary bg-primary/10 text-primary group-hover:bg-primary/20" : "border-border bg-muted text-muted-foreground"}`}
              >
                {" "}
                {step.done ? <Check className="h-4 w-4" /> : step.icon}{" "}
              </div>{" "}
              <div className="flex flex-col gap-0.5">
                {" "}
                <span
                  className={`text-[11px] font-medium leading-tight ${step.done || isActive ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {" "}
                  {step.label}{" "}
                </span>{" "}
                <span className="text-[10px] text-muted-foreground leading-tight truncate max-w-[80px]">
                  {" "}
                  {step.sublabel}{" "}
                </span>{" "}
              </div>{" "}
            </Link>
          );
        })}{" "}
      </div>{" "}
    </div>
  );
}
