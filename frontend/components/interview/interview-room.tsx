"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { useConversation } from "@elevenlabs/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Mic, MicOff, PhoneOff, Loader2 } from "lucide-react";

// Substrings (lowercase) that flag an agent message as its closing line.
// When any of these matches, we start a short grace timer and force-end
// the session if the candidate doesn't pick the conversation back up —
// because the agent doesn't always invoke the `end_call` tool reliably
// after delivering its closing line, and an open session keeps burning
// tokens. English entries are the canonical phrases we pin in the
// `closing_instruction` dynamic variable; Turkish entries cover the
// most-used non-English language. Patterns are deliberately specific
// ("wraps up our interview", not bare "wraps up") to avoid catching
// transitional language mid-conversation.
const CLOSING_PHRASES: ReadonlyArray<string> = [
  "wraps up our interview",
  "end of our interview",
  "end of the interview",
  "end of today's interview",
  "that's all for today",
  "thanks for your time",
  "thank you for your time",
  "best of luck",
  "görüşme sona",
  "görüşmemiz sona",
  "vakit ayırdığınız için teşekkür",
  "ayırdığınız için teşekkür",
  "iyi şanslar",
];

const isClosingMessage = (msg: string): boolean => {
  const lower = msg.toLowerCase();
  return CLOSING_PHRASES.some((p) => lower.includes(p));
};

/** Grace window between detecting the agent's closing line and force-ending. */
const CLOSING_GRACE_MS = 15_000;
/** Inactivity ceiling — no message from either side for this long → force end. */
const INACTIVITY_TIMEOUT_MS = 90_000;
/** Hard session ceiling. Catches stuck sessions that never reach a closing line. */
const SESSION_HARD_LIMIT_MS = 90 * 60 * 1000;

interface InterviewRoomProps {
  interviewId: string;
  /** Candidate context injected into the ElevenLabs agent prompt at session start. */
  dynamicVariables?: Record<string, string | number | boolean>;
}

/**
 * InterviewRoom is the full interactive UI for a live AI interview session.
 *
 * Session lifecycle:
 *  1. User clicks "Start Interview" → we probe microphone permission up
 *     front. A denial cancels the flow here, before any session exists,
 *     so the agent never starts speaking into a one-way pipe.
 *  2. A 15-second countdown begins — giving the user time to prepare.
 *  3. At zero the SDK connects with the signed WebSocket URL.
 *  4. AI speaks  → blue orb glow + sound-wave bars   (isSpeaking)
 *  5. User speaks → green orb glow + mic-wave bars   (mode === "listening")
 *  6. The agent finishes its closing line → the auto-end safety net
 *     (closing-phrase detection / inactivity / hard ceiling) tears down
 *     the session if `end_call` isn't invoked, so token consumption
 *     stops the moment the interview is actually over. The candidate
 *     can also click "End Interview" to short-circuit any of this.
 *  7. onDisconnect → runEvaluation → navigate to results.
 *
 * Must be rendered inside <ConversationProvider> (see page.tsx).
 */
export function InterviewRoom({ interviewId, dynamicVariables }: InterviewRoomProps) {
  const router = useRouter();
  const { getToken } = useAuth();

  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluateError, setEvaluateError] = useState<string | null>(null);

  // 15-second pre-session countdown (null = not active)
  const [countdown, setCountdown] = useState<number | null>(null);

  // Holds the signed URL while the countdown is ticking so we can pass it to
  // startSession() when the counter reaches zero.
  const pendingSignedUrlRef = useRef<string | null>(null);

  // Captured at onConnect; used by both manual end and the SDK's onDisconnect
  // callback (the agent calls the `end_call` tool when the interview wraps).
  const conversationIdRef = useRef<string | null>(null);

  // Idempotency guard so a manual click + the resulting onDisconnect don't
  // both POST to /evaluate and don't double-redirect.
  const evaluationStartedRef = useRef(false);

  // Stable handler for the SDK's onDisconnect — captured by ref so the
  // hook always invokes the latest closure.
  const handleAutoEndRef = useRef<() => void>(() => {});

  // ── Auto-end safety net ──────────────────────────────────────────────
  // Three layers that all converge on the same `conversation.endSession()`
  // call so token consumption stops the moment the interview is over:
  //   - `closingGraceTimer`  → started when the agent says its closing
  //                            line; cancelled if the candidate replies.
  //   - `inactivityTimer`    → reset on every message; fires after a long
  //                            stretch with no traffic from either side.
  //   - `sessionDeadlineTimer` → hard ceiling at SESSION_HARD_LIMIT_MS.
  // All three share `forceEndSessionRef` so the SDK is torn down via the
  // same path; `onDisconnect` then clears the rest of the timers.
  const closingGraceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const sessionDeadlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const forceEndSessionRef = useRef<() => void>(() => {});
  const onMessageRef = useRef<
    (props: { message: string; source: "user" | "ai" }) => void
  >(() => {});

  const clearAutoEndTimers = useCallback(() => {
    if (closingGraceTimerRef.current) {
      clearTimeout(closingGraceTimerRef.current);
      closingGraceTimerRef.current = null;
    }
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
    if (sessionDeadlineTimerRef.current) {
      clearTimeout(sessionDeadlineTimerRef.current);
      sessionDeadlineTimerRef.current = null;
    }
  }, []);

  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    inactivityTimerRef.current = setTimeout(() => {
      forceEndSessionRef.current();
    }, INACTIVITY_TIMEOUT_MS);
  }, []);

  const conversation = useConversation({
    onConnect: ({ conversationId }: { conversationId: string }) => {
      conversationIdRef.current = conversationId;
      // Hard ceiling — fires even if the agent gets stuck or the user
      // abandons the tab. 90 min is well beyond any expected interview.
      sessionDeadlineTimerRef.current = setTimeout(() => {
        forceEndSessionRef.current();
      }, SESSION_HARD_LIMIT_MS);
      resetInactivityTimer();
    },
    onDisconnect: () => {
      clearAutoEndTimers();
      handleAutoEndRef.current();
    },
    onMessage: (props: { message: string; source: "user" | "ai" }) => {
      onMessageRef.current(props);
    },
  });

  // The actual onMessage logic, kept in a ref so the inline callback
  // above can stay stable while still picking up the latest
  // `conversation` reference (for endSession via forceEndSessionRef).
  useEffect(() => {
    forceEndSessionRef.current = () => {
      try {
        // The SDK's endSession is fire-and-forget — any teardown
        // error here is fine to swallow; onDisconnect still runs via
        // the SDK's own lifecycle and triggers evaluation.
        conversation.endSession();
      } catch {
        /* ignore */
      }
    };
  }, [conversation]);

  useEffect(() => {
    onMessageRef.current = ({ message, source }) => {
      // Any message from either side resets the inactivity ceiling.
      resetInactivityTimer();
      if (source === "ai") {
        if (isClosingMessage(message)) {
          // Closing line detected. Give the agent ~15s to invoke the
          // end_call tool itself; if it doesn't, we end from this
          // side so the session stops consuming tokens.
          if (closingGraceTimerRef.current) {
            clearTimeout(closingGraceTimerRef.current);
          }
          closingGraceTimerRef.current = setTimeout(() => {
            forceEndSessionRef.current();
          }, CLOSING_GRACE_MS);
        }
      } else if (source === "user") {
        // The candidate has more to say — cancel any pending auto-end.
        if (closingGraceTimerRef.current) {
          clearTimeout(closingGraceTimerRef.current);
          closingGraceTimerRef.current = null;
        }
      }
    };
  }, [resetInactivityTimer]);

  // Defensive cleanup if the component unmounts mid-session (route
  // change, parent re-render). Prevents the timers from firing against
  // a torn-down conversation handle.
  useEffect(() => {
    return () => {
      clearAutoEndTimers();
    };
  }, [clearAutoEndTimers]);

  const status = conversation.status;
  const isSpeaking = conversation.isSpeaking;
  const mode = conversation.mode; // "speaking" | "listening"
  const isConnected = status === "connected";
  const isSessionActive = isConnected || status === "connecting";

  // true while the user's mic is the active turn
  const isUserTurn = isConnected && mode === "listening";

  // ── Countdown effect ──────────────────────────────────────────────────────

  useEffect(() => {
    if (countdown === null) return;

    if (countdown === 0) {
      // Time's up — connect to ElevenLabs now
      const url = pendingSignedUrlRef.current;
      pendingSignedUrlRef.current = null;
      setCountdown(null);
      if (url) {
        // dynamicVariables are injected into the agent prompt at session start
        // to contextualise the interview with the candidate's profile.
        conversation.startSession({
          signedUrl: url,
          ...(dynamicVariables && Object.keys(dynamicVariables).length > 0 && { dynamicVariables }),
        });
      }
      return;
    }

    const id = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [countdown, conversation]);

  // ── Session start ─────────────────────────────────────────────────────────

  const handleStart = useCallback(async () => {
    setIsStarting(true);
    setStartError(null);

    try {
      // Probe microphone permission BEFORE doing anything else. The SDK
      // happily connects WebRTC even when the user denies mic access —
      // the agent then starts speaking into a one-way pipe (burning
      // tokens, can't be heard back). Asking up front means a denied
      // permission cancels the flow before any session exists.
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        throw new Error(
          "This browser does not expose microphone access. Use a recent Chromium-based browser, Firefox, or Safari.",
        );
      }
      let probe: MediaStream;
      try {
        probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        throw new Error(
          "Microphone access is required for the live interview. Allow microphone access in your browser, then click Start Interview again.",
        );
      }
      // Release the probe tracks — the SDK reacquires them when it
      // calls startSession(). Browsers cache the permission decision,
      // so the user is not re-prompted.
      probe.getTracks().forEach((t) => t.stop());

      const token = await getToken();
      if (!token) throw new Error("Not authenticated — please sign in again.");

      const agentId = process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID;
      if (!agentId) throw new Error("ElevenLabs agent ID is not configured.");

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

      const res = await fetch(
        `${backendUrl}/elevenlabs/token?agentId=${encodeURIComponent(agentId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Token endpoint returned ${res.status}: ${body}`);
      }

      const { signedUrl } = (await res.json()) as { signedUrl: string };

      // Stash the URL and kick off the 15-second countdown
      pendingSignedUrlRef.current = signedUrl;
      setIsStarting(false);
      setCountdown(15);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Failed to start session");
      setIsStarting(false);
    }
  }, [getToken, dynamicVariables]);

  // ── Session end ───────────────────────────────────────────────────────────

  // Single evaluation pipeline used by both manual ("End Interview") and the
  // SDK's onDisconnect callback (fired when the agent invokes the `end_call`
  // tool after its closing line). Idempotent via evaluationStartedRef so
  // overlapping triggers don't double-POST.
  const runEvaluation = useCallback(
    async (conversationId: string | null) => {
      if (evaluationStartedRef.current) return;
      evaluationStartedRef.current = true;

      if (!conversationId) {
        setEvaluateError(
          "Could not capture the conversation ID. Your session may not have connected.",
        );
        router.push("/dashboard");
        return;
      }

      setIsEvaluating(true);
      setEvaluateError(null);

      try {
        const token = await getToken();
        if (!token) throw new Error("Not authenticated — please sign in again.");

        const backendUrl =
          process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

        const res = await fetch(
          `${backendUrl}/interviews/${interviewId}/evaluate`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ conversationId }),
          },
        );

        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Evaluation failed (${res.status}): ${body}`);
        }

        router.push(`/interview/${interviewId}/results`);
      } catch (err) {
        // Allow a retry on transient failure.
        evaluationStartedRef.current = false;
        setEvaluateError(
          err instanceof Error ? err.message : "Failed to run evaluation",
        );
        setIsEvaluating(false);
      }
    },
    [getToken, interviewId, router],
  );

  // Re-bind the auto-end handler whenever runEvaluation's identity changes so
  // the SDK callback (registered once per render) always sees the latest
  // closure and the freshest cached conversationId.
  useEffect(() => {
    handleAutoEndRef.current = () => {
      runEvaluation(conversationIdRef.current);
    };
  }, [runEvaluation]);

  const handleEnd = useCallback(async () => {
    // Cancel a pending countdown (before any session is live)
    if (countdown !== null) {
      pendingSignedUrlRef.current = null;
      setCountdown(null);
      return;
    }

    // Tear the session down. onDisconnect fires from the SDK and runs
    // evaluation through the shared path — no need to call runEvaluation
    // directly here.
    try {
      await conversation.endSession();
    } catch {
      // best-effort — if SDK teardown errors, still try to evaluate
      runEvaluation(conversationIdRef.current);
    }
  }, [conversation, countdown, runEvaluation]);

  // ── Derived UI labels ─────────────────────────────────────────────────────

  const statusLabel: Record<string, string> = {
    disconnected: "Ready",
    connecting: "Connecting…",
    connected: mode === "speaking" ? "AI is speaking…" : "Listening to you…",
    error: "Connection error",
  };

  const statusDotColor: Record<string, string> = {
    disconnected: "bg-zinc-600",
    connecting: "bg-yellow-400 animate-pulse",
    connected: isUserTurn ? "bg-emerald-400 animate-pulse" : "bg-blue-400 animate-pulse",
    error: "bg-red-500",
  };

  const isCountingDown = countdown !== null;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-10 px-4">

      {/* ── Visualizer orb ── */}
      <div className="flex flex-col items-center gap-6">
        <div className="relative flex items-center justify-center w-48 h-48">

          {/* AI speaking — outermost slow ping (blue) */}
          {isSpeaking && (
            <div className="absolute inset-0 rounded-full border border-blue-500/20 animate-ping" />
          )}

          {/* User turn — outermost slow ping (green) */}
          {isUserTurn && !isSpeaking && (
            <div className="absolute inset-0 rounded-full border border-emerald-500/20 animate-ping" />
          )}

          {/* Countdown — outer ring pulse */}
          {isCountingDown && (
            <div className="absolute inset-0 rounded-full border-2 border-amber-400/30 animate-pulse" />
          )}

          {/* Mid pulse ring — AI speaking (blue) */}
          <div
            className={[
              "absolute rounded-full border-2 transition-all duration-500",
              isSpeaking
                ? "inset-4 border-blue-400/50 animate-ping"
                : "inset-8 border-zinc-700/30 opacity-0",
            ].join(" ")}
          />

          {/* Mid pulse ring — user turn (green) */}
          <div
            className={[
              "absolute rounded-full border-2 transition-all duration-500",
              isUserTurn && !isSpeaking
                ? "inset-4 border-emerald-400/50 animate-ping"
                : "inset-8 border-transparent opacity-0",
            ].join(" ")}
          />

          {/* Sound-wave bars — AI speaking (blue) */}
          {isSpeaking && (
            <div className="absolute flex items-end gap-1 h-12">
              {[0.6, 1, 0.8, 1.2, 0.7, 1, 0.5].map((h, i) => (
                <div
                  key={i}
                  className="w-1.5 rounded-full bg-blue-400/70"
                  style={{
                    height: `${h * 100}%`,
                    animation: `soundBar 0.${6 + i}s ease-in-out infinite alternate`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Mic-wave bars — user turn (green) */}
          {isUserTurn && !isSpeaking && (
            <div className="absolute flex items-end gap-1 h-12">
              {[0.5, 0.9, 1.1, 0.7, 1.2, 0.8, 0.6].map((h, i) => (
                <div
                  key={i}
                  className="w-1.5 rounded-full bg-emerald-400/70"
                  style={{
                    height: `${h * 100}%`,
                    animation: `soundBar 0.${5 + i}s ease-in-out infinite alternate`,
                    animationDelay: `${i * 0.07}s`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Core orb */}
          <div
            className={[
              "w-32 h-32 rounded-full flex items-center justify-center transition-all duration-700",
              isSpeaking
                ? "bg-blue-700/40 shadow-[0_0_60px_rgba(59,130,246,0.6)] border-2 border-blue-400/60 scale-110"
                : isUserTurn
                ? "bg-emerald-700/30 shadow-[0_0_50px_rgba(52,211,153,0.45)] border-2 border-emerald-400/50 scale-105"
                : isCountingDown
                ? "bg-amber-900/30 border-2 border-amber-500/40 scale-100"
                : isConnected
                ? "bg-zinc-800/80 border border-zinc-600 scale-100"
                : "bg-zinc-900 border border-zinc-700/60 scale-95",
            ].join(" ")}
          >
            {/* Countdown number overlay */}
            {isCountingDown ? (
              <span className="text-4xl font-bold text-amber-300 tabular-nums leading-none select-none">
                {countdown}
              </span>
            ) : status === "connecting" ? (
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            ) : (
              <svg
                viewBox="0 0 40 40"
                className={[
                  "w-10 h-10 transition-all duration-500",
                  isSpeaking
                    ? "text-blue-300"
                    : isUserTurn
                    ? "text-emerald-300"
                    : "text-zinc-500",
                ].join(" ")}
                fill="currentColor"
              >
                {/* Waveform icon */}
                <rect x="4"  y="16" width="4" height="8"  rx="2" opacity={isSpeaking || isUserTurn ? "1" : "0.4"} />
                <rect x="11" y="10" width="4" height="20" rx="2" opacity={isSpeaking || isUserTurn ? "1" : "0.4"} />
                <rect x="18" y="6"  width="4" height="28" rx="2" />
                <rect x="25" y="10" width="4" height="20" rx="2" opacity={isSpeaking || isUserTurn ? "1" : "0.4"} />
                <rect x="32" y="16" width="4" height="8"  rx="2" opacity={isSpeaking || isUserTurn ? "1" : "0.4"} />
              </svg>
            )}
          </div>
        </div>

        {/* Status label */}
        <div className="text-center">
          <h1 className="text-white text-xl font-semibold tracking-tight">
            {isCountingDown
              ? "Get ready…"
              : statusLabel[status] ?? "Ready"}
          </h1>
          {isCountingDown && (
            <p className="text-amber-400/80 text-sm mt-1">
              Interview starts in {countdown}s
            </p>
          )}
          <p className="text-zinc-600 text-xs mt-2 font-mono">
            Session: {interviewId}
          </p>
        </div>
      </div>

      {/* ── Controls card ── */}
      <Card className="bg-zinc-900/80 border-zinc-800 w-full max-w-sm backdrop-blur-sm">
        <CardContent className="flex flex-col gap-4 pt-6">

          {/* Status indicator row */}
          <div className="flex items-center gap-2 text-sm">
            <span
              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                isCountingDown
                  ? "bg-amber-400 animate-pulse"
                  : (statusDotColor[status] ?? "bg-zinc-600")
              }`}
            />
            <span className="text-zinc-400 capitalize">
              {isCountingDown ? "preparing" : status}
            </span>
            {isConnected && (
              <span className="ml-auto text-xs text-zinc-600">
                {mode === "speaking" ? "AI turn" : "Your turn"}
              </span>
            )}
          </div>

          {/* Error — evaluation failures get an explicit Retry button so
              a transient Gemini 503 doesn't leave the candidate stranded
              on a dead screen. The conversationId is still in ref so the
              retry hits the same idempotent /evaluate endpoint with the
              same payload. */}
          {evaluateError ? (
            <div className="flex flex-col gap-2 rounded-lg border border-red-900/40 bg-red-950/30 px-3 py-2 text-xs text-red-400">
              <p>{evaluateError}</p>
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1.5 self-start border-red-800 bg-red-950/40 text-xs text-red-200 hover:bg-red-950/60"
                onClick={() => runEvaluation(conversationIdRef.current)}
                disabled={isEvaluating}
              >
                {isEvaluating && (
                  <Loader2 className="h-3 w-3 animate-spin" />
                )}
                Retry evaluation
              </Button>
            </div>
          ) : (
            (startError || status === "error") && (
              <p className="rounded-lg border border-red-900/40 bg-red-950/30 px-3 py-2 text-xs text-red-400">
                {startError ?? "Connection error"}
              </p>
            )
          )}

          {/* Evaluation in progress — post-session loader */}
          {isEvaluating && (
            <div className="flex items-center gap-2 text-xs text-blue-300 bg-blue-950/30 border border-blue-900/40 rounded-lg px-3 py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Generating your deep evaluation scorecard…
            </div>
          )}

          {/* Action row */}
          <div className="flex gap-3">
            {/* Mic mute toggle — only active during session */}
            <Button
              variant="outline"
              size="icon"
              disabled={!isConnected}
              onClick={() => conversation.setMuted(!conversation.isMuted)}
              className={[
                "flex-shrink-0 border-zinc-700 transition-colors",
                conversation.isMuted
                  ? "bg-red-950/40 border-red-800 text-red-400 hover:bg-red-950/60"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700 disabled:opacity-30",
              ].join(" ")}
              aria-label={conversation.isMuted ? "Unmute" : "Mute"}
              title={conversation.isMuted ? "Unmute microphone" : "Mute microphone"}
            >
              {conversation.isMuted
                ? <MicOff className="w-4 h-4" />
                : <Mic className="w-4 h-4" />}
            </Button>

            {/* Start / Cancel countdown / End */}
            {isCountingDown ? (
              <Button
                variant="outline"
                className="flex-1 border-amber-700 bg-amber-950/30 text-amber-300 hover:bg-amber-950/50 gap-2"
                onClick={handleEnd}
              >
                Cancel
              </Button>
            ) : isEvaluating ? (
              <Button
                className="flex-1 bg-blue-600 text-white gap-2"
                disabled
              >
                <Loader2 className="w-4 h-4 animate-spin" />
                Evaluating…
              </Button>
            ) : !isSessionActive ? (
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white gap-2"
                onClick={handleStart}
                disabled={isStarting}
              >
                {isStarting
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Starting…</>
                  : "Start Interview"}
              </Button>
            ) : (
              <Button
                variant="outline"
                className="flex-1 border-red-800 bg-red-950/40 text-red-300 hover:bg-red-950/60 gap-2"
                onClick={handleEnd}
              >
                <PhoneOff className="w-4 h-4" />
                End Interview
              </Button>
            )}
          </div>

          {!isSessionActive && !isStarting && !isCountingDown && (
            <p className="text-xs text-zinc-600 text-center">
              Microphone access will be requested when you start.
            </p>
          )}
          {isCountingDown && (
            <p className="text-xs text-zinc-500 text-center">
              You have {countdown} second{countdown !== 1 ? "s" : ""} to prepare before the AI connects.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Keyframe animation for sound bars */}
      <style>{`
        @keyframes soundBar {
          from { transform: scaleY(0.4); }
          to   { transform: scaleY(1.0); }
        }
      `}</style>
    </div>
  );
}
