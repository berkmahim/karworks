"use client";

import { motion } from "framer-motion";
import { BriefcaseBusiness, Lock, MapPin, Search, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApplyToJobButton } from "@/components/applications/apply-to-job-button";
import type { ReactNode } from "react";
import {
  INTERVIEW_CATEGORY_LABELS,
  INTERVIEW_DIFFICULTY_LABELS,
  JOB_WORK_MODE_LABELS,
  type CandidateJobInvitation,
  type JobWorkMode,
  type PublicJobListItem,
} from "@/lib/api";

const ACCENT = "oklch(0.62 0.19 264)";
const ACCENT_2 = "oklch(0.58 0.16 296)";

const WORK_MODE_FILTERS: JobWorkMode[] = ["REMOTE", "HYBRID", "ON_SITE"];

interface JobsContentProps {
  invitations: CandidateJobInvitation[];
  publicJobs: { rows: PublicJobListItem[]; total: number };
  search: string | undefined;
  location: string | undefined;
  workMode: JobWorkMode | undefined;
}

export function JobsContent({
  invitations,
  publicJobs,
  search,
  location,
  workMode,
}: JobsContentProps) {
  return (
    <div
      className="flex flex-col gap-8"
      style={{ ["--kw-accent" as string]: ACCENT, ["--kw-accent-2" as string]: ACCENT_2 }}
    >
      <HeroSection invitationCount={invitations.length} jobCount={publicJobs.total} />
      <InvitationsSection invitations={invitations} />
      <PublicJobsSection
        jobs={publicJobs.rows}
        total={publicJobs.total}
        search={search}
        location={location}
        workMode={workMode}
      />
    </div>
  );
}

/* ── Hero ──────────────────────────────────────────────────────────── */

function HeroSection({
  invitationCount,
  jobCount,
}: {
  invitationCount: number;
  jobCount: number;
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
          Candidate jobs
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Browse <span className="kw-gradient-text">interview-ready</span> roles
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          Start from a recruiter-authored job posting. Public roles are open to
          all candidates; private roles appear here only when your email was
          invited by the hiring team.
        </p>
        <div className="mt-6 flex flex-wrap gap-4">
          <StatPill icon={<Inbox className="h-4 w-4" />} label="Invitations" value={invitationCount} />
          <StatPill icon={<BriefcaseBusiness className="h-4 w-4" />} label="Open positions" value={jobCount} />
        </div>
      </div>
    </motion.section>
  );
}

function StatPill({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-2.5">
      <div
        className="flex h-8 w-8 items-center justify-center rounded-lg"
        style={{ background: `color-mix(in oklch, ${ACCENT} 10%, transparent)` }}
      >
        <span style={{ color: ACCENT }}>{icon}</span>
      </div>
      <div>
        <p className="text-lg font-bold tabular-nums leading-none">{value}</p>
        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  );
}

/* ── Invitations section ────────────────────────────────────────────── */

function InvitationsSection({
  invitations,
}: {
  invitations: CandidateJobInvitation[];
}) {
  return (
    <section className="flex flex-col gap-4">
      <SectionHeader
        title="Invited to you"
        detail={`${invitations.length} private invitation${invitations.length === 1 ? "" : "s"}`}
      />
      {invitations.length > 0 ? (
        <div className="grid gap-3">
          {invitations.map((invitation, i) => (
            <motion.div
              key={invitation.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.06 }}
            >
              <InvitationRow invitation={invitation} />
            </motion.div>
          ))}
        </div>
      ) : (
        <EmptyState text="No private invitations are attached to this account yet." />
      )}
    </section>
  );
}

function InvitationRow({ invitation }: { invitation: CandidateJobInvitation }) {
  return (
    <JobShell
      title={invitation.title}
      companyName={invitation.companyName}
      location={invitation.location}
      workMode={invitation.workMode}
      skills={invitation.skills}
      seniority={invitation.seniority}
      stages={invitation.stages}
      statusLabel={invitation.status}
      jobId={invitation.jobId}
      disabled={!invitation.open}
      icon={<Lock className="h-4 w-4" />}
      isInvitation
    />
  );
}

/* ── Public jobs section ────────────────────────────────────────────── */

function PublicJobsSection({
  jobs,
  total,
  search,
  location,
  workMode,
}: {
  jobs: PublicJobListItem[];
  total: number;
  search: string | undefined;
  location: string | undefined;
  workMode: JobWorkMode | undefined;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 border-b border-border pb-4 md:flex-row md:items-end md:justify-between">
        <SectionHeader
          title="Open positions"
          detail={`${total} public posting${total === 1 ? "" : "s"}`}
        />
        <SearchForm
          search={search}
          location={location}
          workMode={workMode}
        />
      </div>
      {jobs.length > 0 ? (
        <div className="grid gap-3">
          {jobs.map((job, i) => (
            <motion.div
              key={job.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.04 }}
            >
              <PublicJobRow job={job} />
            </motion.div>
          ))}
        </div>
      ) : (
        <EmptyState text="No public postings match this search." />
      )}
    </section>
  );
}

function PublicJobRow({ job }: { job: PublicJobListItem }) {
  return (
    <JobShell
      title={job.title}
      companyName={job.companyName}
      location={job.location}
      workMode={job.workMode}
      skills={job.skills}
      seniority={job.seniority}
      stages={job.stages}
      statusLabel="PUBLIC"
      jobId={job.id}
      disabled={!job.open}
      icon={<BriefcaseBusiness className="h-4 w-4" />}
    />
  );
}

/* ── Search form ────────────────────────────────────────────────────── */

function SearchForm({
  search,
  location,
  workMode,
}: {
  search: string | undefined;
  location: string | undefined;
  workMode: JobWorkMode | undefined;
}) {
  return (
    <form className="grid w-full gap-2 md:w-[640px] md:grid-cols-[1fr_180px_150px_auto]">
      <label className="relative">
        <span className="sr-only">Search jobs</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          name="search"
          defaultValue={search ?? ""}
          placeholder="Search title, skills, company"
          className="h-10 w-full rounded-lg border border-border bg-muted/30 pl-9 pr-3 text-sm outline-none transition-colors focus:border-primary/40 focus:bg-card"
        />
      </label>
      <label>
        <span className="sr-only">Filter by location</span>
        <input
          name="location"
          defaultValue={location ?? ""}
          placeholder="Location"
          className="h-10 w-full rounded-lg border border-border bg-muted/30 px-3 text-sm outline-none transition-colors focus:border-primary/40 focus:bg-card"
        />
      </label>
      <label>
        <span className="sr-only">Filter by work mode</span>
        <select
          name="workMode"
          defaultValue={workMode ?? ""}
          className="h-10 w-full rounded-lg border border-border bg-muted/30 px-3 text-sm outline-none transition-colors focus:border-primary/40 focus:bg-card"
        >
          <option value="">Any mode</option>
          {WORK_MODE_FILTERS.map((option) => (
            <option key={option} value={option}>
              {JOB_WORK_MODE_LABELS[option]}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" variant="outline" className="rounded-lg">
        Search
      </Button>
    </form>
  );
}

/* ── Job card ───────────────────────────────────────────────────────── */

function JobShell({
  title,
  companyName,
  location,
  workMode,
  skills,
  seniority,
  stages,
  statusLabel,
  jobId,
  disabled,
  icon,
  isInvitation = false,
}: {
  title: string;
  companyName: string | null;
  location: string | null;
  workMode: JobWorkMode | null;
  skills: string[];
  seniority: string;
  stages: string[];
  statusLabel: string;
  jobId: string;
  disabled: boolean;
  icon: ReactNode;
  isInvitation?: boolean;
}) {
  return (
    <article
      className={`group grid gap-4 rounded-xl border border-border bg-card p-5 transition-all hover:shadow-md md:grid-cols-[1fr_auto] md:items-center ${
        isInvitation ? "border-primary/20 bg-primary/[0.02]" : "hover:border-foreground/20"
      }`}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${
              isInvitation
                ? "border-primary/30 bg-primary/5 text-primary"
                : "border-border bg-muted/40 text-muted-foreground"
            }`}
          >
            {icon}
            {statusLabel}
          </span>
          <span className="rounded-lg border border-border bg-muted/40 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {INTERVIEW_DIFFICULTY_LABELS[
              seniority as keyof typeof INTERVIEW_DIFFICULTY_LABELS
            ] ?? seniority}
          </span>
        </div>
        <h3 className="mt-3 text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        {companyName && (
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            {companyName}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
          {location && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/30 px-2.5 py-1">
              <MapPin className="h-3.5 w-3.5" />
              {location}
            </span>
          )}
          {workMode && (
            <span className="rounded-lg border border-border bg-muted/30 px-2.5 py-1">
              {JOB_WORK_MODE_LABELS[workMode]}
            </span>
          )}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {stages.map((stage, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              {i > 0 && <span className="text-muted-foreground/40">·</span>}
              {INTERVIEW_CATEGORY_LABELS[
                stage as keyof typeof INTERVIEW_CATEGORY_LABELS
              ] ?? stage}
            </span>
          ))}
        </p>
        {skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skills.slice(0, 6).map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-border bg-muted/30 px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
              >
                {skill}
              </span>
            ))}
            {skills.length > 6 && (
              <span className="rounded-md px-2 py-0.5 font-mono text-[10px] text-muted-foreground/60">
                +{skills.length - 6} more
              </span>
            )}
          </div>
        )}
      </div>
      <ApplyToJobButton jobId={jobId} disabled={disabled} />
    </article>
  );
}

/* ── Shared ─────────────────────────────────────────────────────────── */

function SectionHeader({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <div>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50">
        <Inbox className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}