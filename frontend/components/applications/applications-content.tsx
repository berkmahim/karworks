"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  BriefcaseBusiness,
  MapPin,
  ArrowRight,
  Inbox,
  FileText,
  Clock,
  CheckCircle2,
  Loader2,
  XCircle,
  Archive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  ApplicationStageStatus,
  ApplicationStatus,
  JobApplicationListItem,
} from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

interface ApplicationsContentProps {
  applications: JobApplicationListItem[];
}

export function ApplicationsContent({
  applications,
}: ApplicationsContentProps) {
  const active = applications.filter((a) => a.active);
  const inactive = applications.filter((a) => !a.active);

  const stats = {
    total: applications.length,
    inProgress: applications.filter(
      (a) => a.status === "IN_PROGRESS" || a.status === "UNDER_REVIEW",
    ).length,
    offered: applications.filter(
      (a) => a.status === "HIRED",
    ).length,
    rejected: applications.filter(
      (a) => a.status === "REJECTED" || a.status === "WITHDRAWN",
    ).length,
  };

  return (
    <div
      className="flex flex-col gap-6"
      style={{ ["--kw-accent" as string]: ACCENT, ["--kw-accent-2" as string]: ACCENT_2 }}
    >
      <HeroSection stats={stats} />
      {applications.length > 0 ? (
        <>
          {active.length > 0 && (
            <ApplicationList
              title="Active applications"
              items={active}
            />
          )}
          {inactive.length > 0 && (
            <ApplicationList
              title="Archived"
              items={inactive}
              muted
            />
          )}
        </>
      ) : (
        <EmptyState />
      )}
    </div>
  );
}

/* ── Hero ──────────────────────────────────────────────────────────── */

function HeroSection({
  stats,
}: {
  stats: { total: number; inProgress: number; offered: number; rejected: number };
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="relative overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-8"
    >
      <div
        className="absolute -right-12 -top-12 h-48 w-48 rounded-full opacity-20 blur-3xl"
        style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT_2})` }}
        aria-hidden
      />
      <div className="relative">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Applications
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Your application <span className="kw-gradient-text">timeline</span>
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          Track every role you have applied to, see the current stage, and open
          assignments or review notes without losing the process history.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={<FileText className="h-4 w-4" />} label="Total" value={stats.total} />
          <StatCard icon={<Loader2 className="h-4 w-4" />} label="In progress" value={stats.inProgress} />
          <StatCard icon={<CheckCircle2 className="h-4 w-4" />} label="Offered" value={stats.offered} />
          <StatCard icon={<XCircle className="h-4 w-4" />} label="Closed" value={stats.rejected} />
        </div>
      </div>
    </motion.section>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3">
      <div
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg"
        style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
      >
        <span style={{ color: ACCENT }}>{icon}</span>
      </div>
      <div>
        <p className="text-xl font-bold tabular-nums leading-none">{value}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}

/* ── Application list ───────────────────────────────────────────────── */

function ApplicationList({
  title,
  items,
  muted = false,
}: {
  title: string;
  items: JobApplicationListItem[];
  muted?: boolean;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <span className="text-sm text-muted-foreground">
          {items.length} {items.length === 1 ? "application" : "applications"}
        </span>
      </div>
      <div className="flex flex-col gap-3">
        {items.map((app, i) => (
          <motion.div
            key={app.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.05 }}
          >
            <ApplicationCard application={app} muted={muted} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function ApplicationCard({
  application,
  muted = false,
}: {
  application: JobApplicationListItem;
  muted?: boolean;
}) {
  const { status, currentStageStatus } = application;
  const statusConfig = getStatusConfig(status);
  const stageConfig = getStageStatusConfig(currentStageStatus);

  return (
    <Link
      href={`/applications/${application.id}`}
      className={`group block rounded-xl border bg-card p-5 transition-all hover:shadow-md ${
        muted
          ? "border-border opacity-75 hover:opacity-100"
          : "border-border hover:border-foreground/20"
      }`}
    >
      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${statusConfig.classes}`}
            >
              {statusConfig.icon}
              {status}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${stageConfig.classes}`}
            >
              {stageConfig.icon}
              {currentStageStatus}
            </span>
          </div>
          <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground">
            {application.jobTitle}
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            {application.companyName && (
              <>
                <BriefcaseBusiness className="h-3.5 w-3.5" />
                {application.companyName}
                {application.location && (
                  <>
                    <span className="text-muted-foreground/40">·</span>
                    <MapPin className="h-3.5 w-3.5" />
                    {application.location}
                  </>
                )}
              </>
            )}
            {!application.companyName && application.location && (
              <>
                <MapPin className="h-3.5 w-3.5" />
                {application.location}
              </>
            )}
            {!application.companyName && !application.location && (
              "Company details pending"
            )}
          </p>
        </div>
        <div className="flex items-center gap-4 md:text-right">
          <div>
            <p className="text-sm font-medium text-foreground">
              {application.currentStageName}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground md:justify-end">
              <Clock className="h-3 w-3" />
              Updated{" "}
              {new Date(application.updatedAt).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>
          <ArrowRight className="h-5 w-5 flex-shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
        </div>
      </div>
    </Link>
  );
}

/* ── Empty state ────────────────────────────────────────────────────── */

function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-muted/20 py-16 text-center"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted/50">
        <Inbox className="h-8 w-8 text-muted-foreground" />
      </div>
      <div>
        <h2 className="text-lg font-semibold">No applications yet</h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Browse public roles or open a private invitation to create a
          structured application timeline.
        </p>
      </div>
      <Button asChild className="mt-2 gap-2 rounded-lg">
        <Link href="/jobs">
          Browse jobs
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Button>
    </motion.div>
  );
}

/* ── Status config helpers ──────────────────────────────────────────── */

function getStatusConfig(
  status: ApplicationStatus,
): { icon: React.ReactNode; classes: string } {
  switch (status) {
    case "HIRED":
      return {
        icon: <CheckCircle2 className="h-3 w-3" />,
        classes: "border-success/30 bg-success/10 text-success",
      };
    case "IN_PROGRESS":
    case "UNDER_REVIEW":
      return {
        icon: <Loader2 className="h-3 w-3" />,
        classes: "border-primary/30 bg-primary/10 text-primary",
      };
    case "REJECTED":
    case "WITHDRAWN":
      return {
        icon: <XCircle className="h-3 w-3" />,
        classes: "border-destructive/30 bg-destructive/10 text-destructive",
      };
    case "ARCHIVED":
      return {
        icon: <Archive className="h-3 w-3" />,
        classes: "border-border bg-muted/40 text-muted-foreground",
      };
    default:
      return {
        icon: <FileText className="h-3 w-3" />,
        classes: "border-border bg-muted/40 text-muted-foreground",
      };
  }
}

function getStageStatusConfig(
  status: ApplicationStageStatus,
): { icon: React.ReactNode; classes: string } {
  switch (status) {
    case "PASSED":
    case "COMPLETED":
      return {
        icon: <CheckCircle2 className="h-3 w-3" />,
        classes: "border-success/30 bg-success/10 text-success",
      };
    case "IN_PROGRESS":
    case "UNDER_REVIEW":
    case "SUBMITTED":
      return {
        icon: <Loader2 className="h-3 w-3" />,
        classes: "border-primary/30 bg-primary/10 text-primary",
      };
    case "FAILED":
      return {
        icon: <XCircle className="h-3 w-3" />,
        classes: "border-destructive/30 bg-destructive/10 text-destructive",
      };
    case "SKIPPED":
      return {
        icon: <Archive className="h-3 w-3" />,
        classes: "border-border bg-muted/40 text-muted-foreground",
      };
    default:
      return {
        icon: <Clock className="h-3 w-3" />,
        classes: "border-border bg-muted/40 text-muted-foreground",
      };
  }
}