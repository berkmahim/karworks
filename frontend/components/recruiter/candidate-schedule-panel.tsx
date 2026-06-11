"use client";
import { useMemo, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { CalendarClock, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoHint } from "@/components/ui/info-hint";
import {
  cancelInterviewSchedule,
  createInterviewSchedule,
  fetchCalendarFreeBusy,
  rescheduleInterviewSchedule,
  type InterviewSchedule,
} from "@/lib/api";
function toLocalInputValue(value: string) {
  const date = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function localInputToIso(value: string) {
  return new Date(value).toISOString();
}
export function CandidateSchedulePanel({
  sequentialInterviewId,
  jobId,
  candidateEmail,
  initialSchedules,
}: {
  sequentialInterviewId: string;
  jobId: string | null;
  candidateEmail: string;
  initialSchedules: InterviewSchedule[];
}) {
  const { getToken } = useAuth();
  const [schedules, setSchedules] = useState(initialSchedules);
  const activeSchedule = useMemo(
    () =>
      schedules.find((schedule) => schedule.status !== "CANCELLED") ??
      schedules[0],
    [schedules],
  );
  const [start, setStart] = useState(
    activeSchedule
      ? toLocalInputValue(activeSchedule.scheduledStart)
      : toLocalInputValue(
          new Date(Date.now() + 24 * 60 * 60_000).toISOString(),
        ),
  );
  const [duration, setDuration] = useState(
    String(activeSchedule?.durationMinutes ?? 60),
  );
  const [timezone, setTimezone] = useState(
    activeSchedule?.timezone ??
      Intl.DateTimeFormat().resolvedOptions().timeZone ??
      "UTC",
  );
  const [meetingUrl, setMeetingUrl] = useState(
    activeSchedule?.meetingUrl ?? "",
  );
  const [location, setLocation] = useState(activeSchedule?.location ?? "");
  const [busy, setBusy] = useState<"save" | "cancel" | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availability, setAvailability] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canSubmit =
    start.trim().length > 0 &&
    timezone.trim().length > 0 &&
    Number(duration) >= 15 &&
    !busy;
  const handleSave = async () => {
    if (!canSubmit) return;
    setBusy("save");
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const payload = {
        scheduledStart: localInputToIso(start),
        durationMinutes: Number(duration),
        timezone: timezone.trim(),
        location: location.trim() || undefined,
        meetingUrl: meetingUrl.trim() || undefined,
      };
      const saved =
        activeSchedule && activeSchedule.status !== "CANCELLED"
          ? await rescheduleInterviewSchedule(token, activeSchedule.id, payload)
          : await createInterviewSchedule(token, {
              ...payload,
              sequentialInterviewId,
              ...(jobId ? { jobId } : {}),
              candidateEmail,
            });
      setSchedules((prev) => [
        saved,
        ...prev.filter((schedule) => schedule.id !== saved.id),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save schedule");
    } finally {
      setBusy(null);
    }
  };
  const handleCheckAvailability = async () => {
    setCheckingAvailability(true);
    setAvailability(null);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const from = localInputToIso(start);
      const to = new Date(
        new Date(from).getTime() + Number(duration) * 60_000,
      ).toISOString();
      const result = await fetchCalendarFreeBusy(token, { from, to });
      if (!result) {
        setAvailability("No connected calendar found for free/busy checks.");
      } else if (result.busy.length > 0) {
        setAvailability(
          `${result.provider} shows ${result.busy.length} busy slot(s) overlapping this window.`,
        );
      } else {
        setAvailability(`${result.provider} shows this window as available.`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not check availability",
      );
    } finally {
      setCheckingAvailability(false);
    }
  };
  const handleCancel = async () => {
    if (!activeSchedule || activeSchedule.status === "CANCELLED") return;
    setBusy("cancel");
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error("Not authenticated");
      const cancelled = await cancelInterviewSchedule(token, activeSchedule.id);
      setSchedules((prev) =>
        prev.map((schedule) =>
          schedule.id === cancelled.id ? cancelled : schedule,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not cancel schedule",
      );
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card className="border-border bg-card">
      {" "}
      <CardHeader>
        {" "}
        <CardTitle className="flex items-center gap-2 text-sm">
          {" "}
          <CalendarClock className="h-4 w-4 text-primary" /> Interview schedule{" "}
          <InfoHint content="Book or reschedule a live interview slot for this candidate. Saving emails them a calendar invite with the time, duration, and meeting link." />{" "}
        </CardTitle>{" "}
      </CardHeader>{" "}
      <CardContent className="space-y-4">
        {" "}
        {activeSchedule && (
          <div className="rounded-sm border border-border bg-background/40 p-3 text-sm">
            {" "}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {" "}
              <p className="font-medium text-foreground">
                {" "}
                {new Date(activeSchedule.scheduledStart).toLocaleString()}{" "}
              </p>{" "}
              <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {" "}
                {activeSchedule.status}{" "}
              </span>{" "}
            </div>{" "}
            <p className="mt-1 text-muted-foreground">
              {" "}
              {activeSchedule.durationMinutes} min ·{" "}
              {activeSchedule.timezone}{" "}
            </p>{" "}
            {(activeSchedule.meetingUrl || activeSchedule.location) && (
              <p className="mt-1 truncate text-muted-foreground">
                {" "}
                {activeSchedule.meetingUrl || activeSchedule.location}{" "}
              </p>
            )}{" "}
          </div>
        )}{" "}
        <div className="grid gap-3 sm:grid-cols-2">
          {" "}
          <div className="space-y-2">
            {" "}
            <Label htmlFor="schedule-start">Date and time</Label>{" "}
            <Input
              id="schedule-start"
              type="datetime-local"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />{" "}
          </div>{" "}
          <div className="space-y-2">
            {" "}
            <Label htmlFor="schedule-duration">Duration</Label>{" "}
            <Input
              id="schedule-duration"
              type="number"
              min={15}
              max={480}
              step={15}
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
            />{" "}
          </div>{" "}
          <div className="space-y-2">
            {" "}
            <Label htmlFor="schedule-timezone">Timezone</Label>{" "}
            <Input
              id="schedule-timezone"
              value={timezone}
              onChange={(event) => setTimezone(event.target.value)}
              placeholder="Europe/Istanbul"
            />{" "}
          </div>{" "}
          <div className="space-y-2">
            {" "}
            <Label htmlFor="schedule-location">Location</Label>{" "}
            <Input
              id="schedule-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Google Meet"
            />{" "}
          </div>{" "}
          <div className="space-y-2 sm:col-span-2">
            {" "}
            <Label htmlFor="schedule-meeting-url">Meeting URL</Label>{" "}
            <Input
              id="schedule-meeting-url"
              value={meetingUrl}
              onChange={(event) => setMeetingUrl(event.target.value)}
              placeholder="https://meet.google.com/..."
            />{" "}
          </div>{" "}
        </div>{" "}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {" "}
          {error ? (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              {" "}
              Saving sends an updated calendar invite to {candidateEmail}.{" "}
              {availability ? ` ${availability}` : ""}{" "}
            </p>
          )}{" "}
          <div className="flex gap-2">
            {" "}
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={handleCheckAvailability}
              disabled={checkingAvailability || !canSubmit}
            >
              {" "}
              {checkingAvailability && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}{" "}
              Check availability</Button>{" "}
            {activeSchedule && activeSchedule.status !== "CANCELLED" && (
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={handleCancel}
                disabled={!!busy}
              >
                {" "}
                {busy === "cancel" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}{" "}
                Cancel</Button>
            )}{" "}
            <Button
              type="button"
              className="gap-2"
              onClick={handleSave}
              disabled={!canSubmit}
            >
              {" "}
              {busy === "save" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}{" "}
              {activeSchedule && activeSchedule.status !== "CANCELLED"
                ? "Reschedule"
                : "Schedule"}</Button>{" "}
          </div>{" "}
        </div>{" "}
      </CardContent>{" "}
    </Card>
  );
}
