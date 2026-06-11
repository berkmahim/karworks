"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  downloadAuditLogCsv,
  fetchAuditLog,
  type AuditLogFilters,
  type AuditLogPage,
  type AuditLogRow,
} from "@/lib/api"; /** Page size for paginated audit feed. Matches the server's default. */
const PAGE_SIZE = 50; /** * Known audit `action` strings, surfaced as a dropdown so recruiters can * filter without remembering the exact key. The list mirrors every * `audit.record({ action })` call site in the backend. The `__all__` * sentinel maps to "no filter". */
const ACTION_OPTIONS: { value: string; label: string }[] = [
  { value: "__all__", label: "All actions" },
  { value: "job.create", label: "Job: created" },
  { value: "job.update", label: "Job: updated" },
  { value: "job.close", label: "Job: closed" },
  { value: "job.reopen", label: "Job: reopened" },
  { value: "job.delete", label: "Job: deleted" },
  { value: "candidate.status.update", label: "Candidate: status updated" },
  { value: "candidate.note.update", label: "Candidate: note updated" },
  { value: "candidate.communication.send", label: "Candidate: email sent" },
  { value: "candidates.export.csv", label: "Export: candidates CSV" },
  { value: "candidates.export.pdf", label: "Export: candidates PDF" },
  { value: "audit.export.csv", label: "Export: audit CSV" },
  { value: "analytics.export.csv", label: "Export: analytics CSV" },
  { value: "ats.integration.upsert", label: "ATS: integration changed" },
  { value: "recruiter.settings.update", label: "Settings: updated" },
];
const TARGET_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "__all__", label: "All target types" },
  { value: "JobPosting", label: "Job posting" },
  { value: "SequentialInterview", label: "Sequential interview" },
  { value: "RecruiterCommunication", label: "Communication" },
  { value: "CandidateExport", label: "Candidate export" },
  { value: "AuditExport", label: "Audit export" },
  { value: "AnalyticsExport", label: "Analytics export" },
  { value: "AtsIntegration", label: "ATS integration" },
  { value: "RecruiterOrgSettings", label: "Org settings" },
];
const ACTION_LABELS: Record<string, string> = Object.fromEntries(
  ACTION_OPTIONS.filter((o) => o.value !== "__all__").map((o) => [
    o.value,
    o.label,
  ]),
);
interface FormState {
  action: string;
  actorSearch: string;
  targetType: string;
  search: string;
  from: string;
  to: string;
}
const EMPTY_FORM: FormState = {
  action: "__all__",
  actorSearch: "",
  targetType: "__all__",
  search: "",
  from: "",
  to: "",
};
function formToFilters(state: FormState, page: number): AuditLogFilters {
  return {
    action: state.action !== "__all__" ? state.action : undefined,
    actorUserId: state.actorSearch.trim() || undefined,
    targetType: state.targetType !== "__all__" ? state.targetType : undefined,
    search: state.search.trim() || undefined,
    from: state.from ? new Date(state.from).toISOString() : undefined,
    to: state.to ? new Date(state.to).toISOString() : undefined,
    page,
    pageSize: PAGE_SIZE,
  };
} /** * Recruiter audit log workspace. Server pre-fetches the first page; this * component owns filter state, pagination, refresh, and the CSV download * (which honors the filters and ignores pagination). */
export function AuditLogView({ initialPage }: { initialPage: AuditLogPage }) {
  const { getToken } = useAuth();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [applied, setApplied] = useState<FormState>(EMPTY_FORM);
  const [page, setPage] = useState(initialPage.page || 1);
  const [data, setData] = useState<AuditLogPage>(initialPage);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(data.total / (data.pageSize || PAGE_SIZE))),
    [data.total, data.pageSize],
  );
  const refresh = useCallback(
    async (nextForm: FormState, nextPage: number) => {
      const token = await getToken();
      if (!token) return;
      setLoading(true);
      try {
        const next = await fetchAuditLog(
          token,
          formToFilters(nextForm, nextPage),
        );
        setData(next);
        setApplied(nextForm);
        setPage(next.page);
      } finally {
        setLoading(false);
      }
    },
    [getToken],
  );
  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void refresh(form, 1);
  };
  const onReset = () => {
    setForm(EMPTY_FORM);
    void refresh(EMPTY_FORM, 1);
  };
  const onDownload = async () => {
    const token = await getToken();
    if (!token) return;
    setDownloading(true);
    try {
      await downloadAuditLogCsv(token, formToFilters(applied, 1));
    } finally {
      setDownloading(false);
    }
  };
  // If the user lands on /recruiter/audit with the initial server-fetched
  // page and changes filters, we want to refetch — but on initial mount
  // we already have the data, so no kick-off effect needed.
  useEffect(() => {
    /* intentionally empty — server provides first page */
  }, []);
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <form
        onSubmit={onSubmit}
        className="grid gap-4 rounded-sm border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {" "}
        <div className="space-y-2">
          {" "}
          <Label htmlFor="audit-action" className="flex items-center gap-1">
            {" "}
            Action{" "}
            <InfoHint content="Filter to a single type of event, such as a job being created or a candidate's status changing." />{" "}
          </Label>{" "}
          <Select
            value={form.action}
            onValueChange={(value) => setForm((f) => ({ ...f, action: value }))}
          >
            {" "}
            <SelectTrigger id="audit-action">
              {" "}
              <SelectValue placeholder="All actions" />{" "}
            </SelectTrigger>{" "}
            <SelectContent>
              {" "}
              {ACTION_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {" "}
                  {option.label}{" "}
                </SelectItem>
              ))}{" "}
            </SelectContent>{" "}
          </Select>{" "}
        </div>{" "}
        <div className="space-y-2">
          {" "}
          <Label
            htmlFor="audit-target-type"
            className="flex items-center gap-1"
          >
            {" "}
            Target type{" "}
            <InfoHint content="The kind of object an event acted on — for example a job posting, an interview, or org settings." />{" "}
          </Label>{" "}
          <Select
            value={form.targetType}
            onValueChange={(value) =>
              setForm((f) => ({ ...f, targetType: value }))
            }
          >
            {" "}
            <SelectTrigger id="audit-target-type">
              {" "}
              <SelectValue placeholder="All target types" />{" "}
            </SelectTrigger>{" "}
            <SelectContent>
              {" "}
              {TARGET_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {" "}
                  {option.label}{" "}
                </SelectItem>
              ))}{" "}
            </SelectContent>{" "}
          </Select>{" "}
        </div>{" "}
        <div className="space-y-2">
          {" "}
          <Label htmlFor="audit-actor" className="flex items-center gap-1">
            {" "}
            Actor (Clerk user id){" "}
            <InfoHint content="Show only events performed by one team member. Paste their Clerk user id (starts with “user_”). Scheduled jobs appear as “system”." />{" "}
          </Label>{" "}
          <Input
            id="audit-actor"
            placeholder="user_..."
            value={form.actorSearch}
            onChange={(event) =>
              setForm((f) => ({ ...f, actorSearch: event.target.value }))
            }
          />{" "}
        </div>{" "}
        <div className="space-y-2">
          {" "}
          <Label htmlFor="audit-from">From</Label>{" "}
          <Input
            id="audit-from"
            type="date"
            value={form.from}
            onChange={(event) =>
              setForm((f) => ({ ...f, from: event.target.value }))
            }
          />{" "}
        </div>{" "}
        <div className="space-y-2">
          {" "}
          <Label htmlFor="audit-to">To</Label>{" "}
          <Input
            id="audit-to"
            type="date"
            value={form.to}
            onChange={(event) =>
              setForm((f) => ({ ...f, to: event.target.value }))
            }
          />{" "}
        </div>{" "}
        <div className="space-y-2">
          {" "}
          <Label htmlFor="audit-search">Search</Label>{" "}
          <Input
            id="audit-search"
            placeholder="action / target type / target id"
            value={form.search}
            onChange={(event) =>
              setForm((f) => ({ ...f, search: event.target.value }))
            }
          />{" "}
        </div>{" "}
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          {" "}
          <Button type="submit" disabled={loading} className="gap-2">
            {" "}
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}{" "}
            Apply filters</Button>{" "}
          <Button
            type="button"
            variant="ghost"
            onClick={onReset}
            disabled={loading}
          >
            {" "}
            Reset</Button>{" "}
          <div className="ml-auto">
            {" "}
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={onDownload}
              disabled={downloading}
            >
              {" "}
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}{" "}
              Export CSV</Button>{" "}
          </div>{" "}
        </div>{" "}
      </form>{" "}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {" "}
        <p>
          {" "}
          {data.total === 0
            ? "No matching events"
            : `Showing ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.total)} of ${data.total}`}{" "}
        </p>{" "}
        <div className="flex items-center gap-2">
          {" "}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || page <= 1}
            onClick={() => void refresh(applied, page - 1)}
          >
            {" "}
            Previous</Button>{" "}
          <span aria-live="polite">
            {" "}
            Page {data.page} of {totalPages}{" "}
          </span>{" "}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || page >= totalPages}
            onClick={() => void refresh(applied, page + 1)}
          >
            {" "}
            Next</Button>{" "}
        </div>{" "}
      </div>{" "}
      <div className="overflow-hidden rounded-sm border border-border bg-card">
        {" "}
        {data.rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            {" "}
            No audit events matched the active filters.{" "}
          </p>
        ) : (
          <table className="w-full text-sm">
            
            <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
              
              <tr>
                
                <th className="px-4 py-3 text-left">
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Time{" "}
                    <InfoHint content="When the event happened, shown in your local timezone." />{" "}
                  </span>{" "}
                </th>
                <th className="px-4 py-3 text-left">
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Action{" "}
                    <InfoHint content="What happened. The small grey text below is the raw event key used by the API." />{" "}
                  </span>{" "}
                </th>
                <th className="px-4 py-3 text-left">
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Target{" "}
                    <InfoHint content="The object the action affected — its type and unique id." />{" "}
                  </span>{" "}
                </th>
                <th className="px-4 py-3 text-left">
                  {" "}
                  <span className="inline-flex items-center gap-1">
                    {" "}
                    Actor{" "}
                    <InfoHint content="Who performed the action. Shows their email when available; “system (scheduled)” marks automated background jobs." />{" "}
                  </span>{" "}
                </th>
              </tr>
            </thead>
            <tbody>
              
              {data.rows.map((row) => (
                <AuditRow key={row.id} row={row} />
              ))}
            </tbody>
          </table>
        )}{" "}
      </div>{" "}
    </div>
  );
}
function AuditRow({ row }: { row: AuditLogRow }) {
  const actionLabel = ACTION_LABELS[row.action] ?? row.action;
  const actorLabel =
    row.actorEmail ??
    (row.actorUserId === "system" ? "system (scheduled)" : row.actorUserId);
  return (
    <tr className="border-t border-border align-top">
      
      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
        {" "}
        {new Date(row.createdAt).toLocaleString()}{" "}
      </td>
      <td className="px-4 py-3 font-medium text-foreground">
        {" "}
        <div>{actionLabel}</div>{" "}
        <div className="text-xs text-muted-foreground">{row.action}</div>{" "}
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        {" "}
        <div>{row.targetType}</div>{" "}
        <div className="text-xs">{row.targetId}</div>{" "}
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        {" "}
        <div className="text-foreground">{actorLabel}</div>{" "}
        {row.actorEmail ? (
          <div className="text-xs">{row.actorUserId}</div>
        ) : null}{" "}
      </td>
    </tr>
  );
}
