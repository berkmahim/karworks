"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowLeft,
  Bot,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  ListChecks,
  Target,
  User as UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TopNav } from "@/components/layout/top-nav";
import {
  audioUrlFor,
  fetchEvaluation,
  fetchReplay,
  fetchReplayInsights,
  type InterviewEvaluation,
  type ReplayInsightsResponse,
  type ReplayResponse,
} from "@/lib/api";
import { cn } from "@/lib/utils"; /** * `/interview/[id]/replay` — synced transcript + audio replay. * * Layout: * - Sticky audio scrubber at the top. * - Transcript timeline below — each turn is a card. Clicking a card * seeks the audio. While the audio is playing, the active card auto- * scrolls into view. * - Per-question coaching annotations (from the existing evaluation) are * inlined alongside their matching candidate turn when the question * text matches. * * Audio; loading: we can't put the audio URL directly on `<audio src>` * because the proxy endpoint needs a Bearer token and `<audio>` only * sends cookies. So we fetch the audio with auth, turn it into a blob * URL, and assign that. Trade-off: the whole audio loads up-front instead * of streaming — acceptable for typical 5-15 minute interviews. We could * add Range support to the backend later if it becomes an issue. */
export default function ReplayPage() {
  const params = useParams();
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();
  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const turnRefs = useRef<Array<HTMLLIElement | null>>([]);
  const [replay, setReplay] = useState<ReplayResponse | null>(null);
  const [evaluation, setEvaluation] = useState<InterviewEvaluation | null>(
    null,
  );
  const [insights, setInsights] = useState<ReplayInsightsResponse | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    let createdBlobUrl: string | null = null;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) {
        setLoading(false);
        return;
      }
      // Pull transcript and evaluation in parallel — both are independent.
      const [r, e, insightPayload] = await Promise.all([
        fetchReplay(interviewId, token),
        fetchEvaluation(interviewId, token),
        fetchReplayInsights(interviewId, token),
      ]);
      if (cancelled) return;
      if (!r) {
        setError("Replay isn't available for this interview yet.");
        setLoading(false);
        return;
      }
      setReplay(r);
      setEvaluation(e);
      setInsights(insightPayload);
      setLoading(false);
      // Audio fetch with the Bearer token. We turn the blob into an object
      // URL so the <audio> element doesn't need to know about Clerk auth.
      try {
        const audioRes = await fetch(audioUrlFor(interviewId), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!audioRes.ok) throw new Error(`audio ${audioRes.status}`);
        const blob = await audioRes.blob();
        if (cancelled) return;
        createdBlobUrl = URL.createObjectURL(blob);
        setAudioUrl(createdBlobUrl);
      } catch {
        // Non-fatal — the page is still useful as a transcript-only view.
        if (!cancelled) {
          setAudioError(
            "Audio is unavailable for this interview, but you can still read the transcript.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      // Always revoke — leaking blob URLs holds the entire audio in memory.
      if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
    };
  }, [isLoaded, getToken, interviewId]);
  // Build a quick map from question text → coaching feedback so we can
  // inline annotations next to the matching candidate turn. The match is
  // "did the agent ask this exact question right before this candidate
  // turn?" — same heuristic the evaluator used.
  const feedbackByQuestion = useMemo(() => {
    const m = new Map<
      string,
      NonNullable<InterviewEvaluation["questionFeedback"]>[number]
    >();
    for (const f of evaluation?.questionFeedback ?? []) {
      m.set(f.question.trim().toLowerCase(), f);
    }
    return m;
  }, [evaluation]);
  // Track the currently-playing turn based on the audio's currentTime.
  // We pick the LAST turn whose timestamp is <= currentTime.
  const activeTurnIndex = useMemo(() => {
    if (!replay || !replay.turns.length) return -1;
    let lastIdx = -1;
    for (let i = 0; i < replay.turns.length; i++) {
      const t = replay.turns[i].timeInCallSecs ?? 0;
      if (t <= currentTime) lastIdx = i;
      else break;
    }
    return lastIdx;
  }, [replay, currentTime]);
  // Auto-scroll the active turn into view, but only when the user is
  // actually playing — otherwise random scroll-jumps fight whatever they're
  // reading.
  useEffect(() => {
    if (!playing || activeTurnIndex < 0) return;
    const el = turnRefs.current[activeTurnIndex];
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeTurnIndex, playing]);
  const seekTo = useCallback((secs: number) => {
    const audio = audioRef.current;
    if (!audio) {
      setCurrentTime(secs);
      // still update timeline highlight even without audio
      return;
    }
    audio.currentTime = secs;
    setCurrentTime(secs);
  }, []);
  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play();
    else audio.pause();
  };
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        {" "}
        <TopNav />{" "}
        <div className="flex items-center justify-center py-32">
          {" "}
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />{" "}
        </div>{" "}
      </div>
    );
  }
  if (error || !replay) {
    return (
      <div className="min-h-screen bg-background">
        {" "}
        <TopNav />{" "}
        <div className="mx-auto max-w-2xl px-4 py-16 text-center flex flex-col items-center gap-4">
          {" "}
          <h1 className="text-xl font-semibold text-foreground">
            {" "}
            Replay unavailable{" "}
          </h1>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            {error ?? "We couldn't load this replay."}{" "}
          </p>{" "}
          <Button
            variant="outline"
            onClick={() => router.push(`/interview/${interviewId}/results`)}
          >
            {" "}
            Back to scorecard
          </Button>{" "}
        </div>{" "}
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-background">
      {" "}
      <TopNav />{" "}
      <div className="mx-auto max-w-3xl px-4 py-8 flex flex-col gap-4">
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push(`/interview/${interviewId}/results`)}
            className="gap-1.5"
          >
            {" "}
            <ArrowLeft className="w-4 h-4" /> Back to scorecard
          </Button>{" "}
        </div>{" "}
        <div className="flex flex-col gap-1">
          {" "}
          <h1 className="text-2xl font-bold text-foreground">
            {" "}
            Interview replay{" "}
          </h1>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Click any turn to jump there. Coaching notes appear inline next to
            your answers.{" "}
          </p>{" "}
        </div>{" "}
        {insights && <ReplayIntelligencePanel insights={insights} />}{" "}
        {/* Sticky audio bar */}{" "}
        <div className="sticky top-16 z-10 flex flex-col gap-2 rounded-sm border border-border bg-card/95  p-3">
          {" "}
          {audioError && !audioUrl && (
            <p className="text-xs text-amber-600 dark:text-amber-600 dark:text-amber-400">
              {" "}
              {audioError}{" "}
            </p>
          )}{" "}
          {audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) =>
                setDuration(e.currentTarget.duration || replay.durationSecs)
              }
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              preload="metadata"
              className="hidden"
            />
          )}{" "}
          <div className="flex items-center gap-3">
            {" "}
            <Button
              size="icon"
              variant="outline"
              disabled={!audioUrl}
              onClick={togglePlay}
              className="h-9 w-9 flex-shrink-0"
            >
              {" "}
              {playing ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </Button>{" "}
            <div className="flex-1 flex items-center gap-2">
              {" "}
              <span className="tabular-nums text-xs text-muted-foreground w-10">
                {" "}
                {formatTime(currentTime)}{" "}
              </span>{" "}
              <input
                type="range"
                min={0}
                max={duration || replay.durationSecs}
                step={0.5}
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="flex-1 accent-primary cursor-pointer"
              />{" "}
              <span className="tabular-nums text-xs text-muted-foreground w-10 text-right">
                {" "}
                {formatTime(duration || replay.durationSecs)}{" "}
              </span>{" "}
            </div>{" "}
          </div>{" "}
        </div>{" "}
        {/* Timeline */}{" "}
        <ul className="flex flex-col gap-2 pb-12">
          {" "}
          {replay.turns.map((turn, i) => {
            const isUser = turn.role === "user";
            const isActive = i === activeTurnIndex;
            const t = turn.timeInCallSecs ?? 0;
            // For each user turn, look at the IMMEDIATELY PRECEDING agent
            // turn — that's the question the candidate was answering. If
            // the evaluator generated coaching for that question, attach
            // it to this row.
            let coaching: ReturnType<typeof feedbackByQuestion.get> = undefined;
            if (isUser && i > 0) {
              const prev = replay.turns[i - 1];
              if (prev.role === "agent" && prev.message) {
                coaching = feedbackByQuestion.get(
                  prev.message.trim().toLowerCase(),
                );
              }
            }
            return (
              <li
                key={i}
                ref={(el) => {
                  turnRefs.current[i] = el;
                }}
              >
                {" "}
                <button
                  type="button"
                  onClick={() => seekTo(t)}
                  className={cn(
                    "w-full text-left rounded-sm border transition-colors",
                    isActive
                      ? "border-primary/60 bg-primary/5"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  {" "}
                  <div className="flex items-start gap-3 p-3">
                    {" "}
                    <div
                      className={cn(
                        "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border",
                        isUser
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border bg-muted text-muted-foreground",
                      )}
                    >
                      {" "}
                      {isUser ? (
                        <UserIcon className="w-3.5 h-3.5" />
                      ) : (
                        <Bot className="w-3.5 h-3.5" />
                      )}{" "}
                    </div>{" "}
                    <div className="flex-1 min-w-0">
                      {" "}
                      <div className="flex items-baseline gap-2">
                        {" "}
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {" "}
                          {isUser ? "You" : "Interviewer"}{" "}
                        </span>{" "}
                        <span className="tabular-nums text-[11px] text-muted-foreground">
                          {" "}
                          {formatTime(t)}{" "}
                        </span>{" "}
                      </div>{" "}
                      <p className="mt-0.5 text-sm text-foreground leading-relaxed whitespace-pre-line">
                        {" "}
                        {turn.message ?? ""}{" "}
                      </p>{" "}
                    </div>{" "}
                  </div>{" "}
                </button>{" "}
                {/* Inline coaching for the candidate's answer */}{" "}
                {coaching && (
                  <Card className="ml-10 mt-1.5 mb-1 border-zinc-500/30 bg-zinc-500/5">
                    {" "}
                    <CardContent className="p-3 flex flex-col gap-1.5">
                      {" "}
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                        {" "}
                        Coaching · marked {coaching.strength}{" "}
                      </div>{" "}
                      <p className="text-xs text-foreground leading-relaxed">
                        {" "}
                        {coaching.feedback}{" "}
                      </p>{" "}
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {" "}
                        <span className="font-semibold">Stronger:</span>{" "}
                        {coaching.suggestedAnswer}{" "}
                      </p>{" "}
                    </CardContent>{" "}
                  </Card>
                )}{" "}
              </li>
            );
          })}{" "}
        </ul>{" "}
      </div>{" "}
    </div>
  );
}
function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
function ReplayIntelligencePanel({
  insights,
}: {
  insights: ReplayInsightsResponse;
}) {
  const topMoment = insights.moments[0] ?? null;
  return (
    <Card className="border-primary/20 bg-primary/5">
      {" "}
      <CardContent className="grid gap-4 p-4">
        {" "}
        <div className="flex items-start gap-3">
          {" "}
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
            {" "}
            <ListChecks className="h-4 w-4" />{" "}
          </div>{" "}
          <div>
            {" "}
            <div className="text-sm font-semibold text-foreground">
              {" "}
              Replay intelligence{" "}
            </div>{" "}
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {" "}
              {insights.summary}{" "}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        <div className="grid gap-3 md:grid-cols-2">
          {" "}
          {topMoment && (
            <div className="rounded-sm border border-border bg-background/50 p-3">
              {" "}
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {" "}
                <Target className="h-3.5 w-3.5 text-primary" /> Moment to
                review{" "}
              </div>{" "}
              <p className="mt-2 text-sm font-medium text-foreground">
                {" "}
                {topMoment.question}{" "}
              </p>{" "}
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {" "}
                {topMoment.observation}{" "}
              </p>{" "}
            </div>
          )}{" "}
          {insights.practicePrompts.length > 0 && (
            <div className="rounded-sm border border-border bg-background/50 p-3">
              {" "}
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {" "}
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" /> Next
                practice prompt{" "}
              </div>{" "}
              <p className="mt-2 text-sm leading-relaxed text-foreground">
                {" "}
                {insights.practicePrompts[0]}{" "}
              </p>{" "}
            </div>
          )}{" "}
        </div>{" "}
      </CardContent>{" "}
    </Card>
  );
}
