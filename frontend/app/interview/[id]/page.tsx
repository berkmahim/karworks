"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getUserRole } from "@/lib/user";
import { useInterviewStream } from "@/hooks/useInterviewStream";
import { Mic, MicOff, PhoneOff } from "lucide-react";

/**
 * InterviewRoomPage is the live interview UI for candidates.
 *
 * Architecture:
 *  - RBAC: if the signed-in user is a RECRUITER they are redirected immediately.
 *  - The `useInterviewStream` hook manages the Socket.IO connection to the
 *    Nest.js WebSocket gateway and exposes startInterview / endInterview actions.
 *  - Visual state: a pulsing ring indicates when the AI is "speaking" (i.e. when
 *    audio_out frames are being received). The mic-mute toggle will be wired to
 *    MediaRecorder in Phase 5 (PCM16 audio buffering).
 *  - Connection status is logged to the console for now; a status indicator is
 *    shown in the UI to assist with development.
 */
export default function InterviewRoomPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoaded } = useUser();

  const interviewId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  // RBAC — only CANDIDATEs can access the interview room
  useEffect(() => {
    if (!isLoaded) return;
    const role = getUserRole(user);
    if (role === "RECRUITER") {
      router.replace("/recruiter");
    }
  }, [isLoaded, user, router]);

  const [isMuted, setIsMuted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  // Detect incoming AI audio to drive the speaking animation
  const handleAudioOut = useCallback((audioBase64: string) => {
    console.log(
      `[InterviewRoom] audio_out received (bytes=${audioBase64.length}, interviewId=${interviewId})`,
    );
    setIsAiSpeaking(true);
    // Clear the "speaking" indicator after the chunk duration (~200ms slots)
    setTimeout(() => setIsAiSpeaking(false), 300);
  }, [interviewId]);

  const { status, error, startInterview, endInterview } = useInterviewStream(
    interviewId,
    handleAudioOut,
  );

  // Log connection status changes for development visibility
  useEffect(() => {
    console.log(`[InterviewRoom] Connection status changed → ${status}`);
  }, [status]);

  const handleStart = () => {
    startInterview();
    setHasStarted(true);
  };

  const handleEnd = () => {
    endInterview();
    router.push("/dashboard");
  };

  const statusColor: Record<string, string> = {
    idle: "text-zinc-500",
    connecting: "text-yellow-400",
    connected: "text-green-400",
    error: "text-red-400",
    disconnected: "text-zinc-500",
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-8 px-4">
      {/* AI Speaking Indicator */}
      <div className="flex flex-col items-center gap-6">
        <div className="relative flex items-center justify-center">
          {/* Outer pulse ring — only animates when AI is speaking */}
          <div
            className={[
              "absolute rounded-full border-2 border-blue-500/40 transition-all duration-300",
              isAiSpeaking ? "w-40 h-40 animate-ping opacity-75" : "w-32 h-32 opacity-0",
            ].join(" ")}
          />
          {/* Secondary pulse ring */}
          {isAiSpeaking && (
            <div className="absolute w-36 h-36 rounded-full border border-blue-400/20 animate-ping animation-delay-150" />
          )}
          {/* Core orb */}
          <div
            className={[
              "w-28 h-28 rounded-full flex items-center justify-center transition-all duration-500",
              isAiSpeaking
                ? "bg-blue-600/30 shadow-[0_0_40px_rgba(59,130,246,0.5)] border border-blue-500/60"
                : "bg-zinc-900 border border-zinc-700",
            ].join(" ")}
          >
            <span className="text-3xl select-none">
              {isAiSpeaking ? "🎙️" : "🤖"}
            </span>
          </div>
        </div>

        <div className="text-center">
          <h1 className="text-white text-xl font-semibold">
            {!hasStarted
              ? "Ready to begin your interview"
              : isAiSpeaking
              ? "AI is speaking…"
              : "Listening…"}
          </h1>
          {/* Full UUID displayed for visual confirmation that a real DB session exists */}
          <p className="text-zinc-600 text-xs mt-2 font-mono">
            Session: {interviewId}
          </p>
        </div>
      </div>

      {/* Controls */}
      <Card className="bg-zinc-900 border-zinc-800 w-full max-w-sm">
        <CardContent className="flex flex-col gap-4 pt-6">
          {/* Connection status */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-zinc-500">Connection:</span>
            <span className={`font-medium capitalize ${statusColor[status] ?? "text-zinc-400"}`}>
              {status}
            </span>
            {status === "connected" && (
              <span className="ml-auto w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            )}
          </div>

          {error && (
            <p className="text-red-400 text-xs bg-red-950/30 border border-red-900/50 rounded px-3 py-2">
              {error}
            </p>
          )}

          {/* Action buttons */}
          <div className="flex gap-3">
            {/* Mic mute toggle */}
            <Button
              variant="outline"
              size="icon"
              className={[
                "flex-shrink-0 border-zinc-700 transition-colors",
                isMuted
                  ? "bg-red-950/40 border-red-800 text-red-400 hover:bg-red-950/60"
                  : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700",
              ].join(" ")}
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>

            {/* Start / End interview */}
            {!hasStarted ? (
              <Button
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                disabled={status !== "connected"}
                onClick={handleStart}
              >
                Start Interview
              </Button>
            ) : (
              <Button
                className="flex-1 bg-red-900/60 hover:bg-red-900/80 border border-red-800 text-red-300"
                variant="outline"
                onClick={handleEnd}
              >
                <PhoneOff className="w-4 h-4 mr-2" />
                End Interview
              </Button>
            )}
          </div>

          {!hasStarted && status === "connected" && (
            <p className="text-xs text-zinc-600 text-center">
              Click &quot;Start Interview&quot; when you&apos;re ready. The AI will introduce itself.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
