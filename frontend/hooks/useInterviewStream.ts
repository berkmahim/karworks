"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@clerk/nextjs";

/** Possible states of the Socket.IO connection to the interview gateway. */
export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "error"
  | "disconnected";

/** Events the server can emit to the client. */
interface ServerToClientEvents {
  audio_out: (payload: { interviewId: string; audio: string }) => void;
  start_interview: (data: { status: string }) => void;
  end_interview: (data: { status: string }) => void;
}

/** Events the client can emit to the server. */
interface ClientToServerEvents {
  start_interview: (payload: { interviewId: string }) => void;
  audio_in: (payload: { interviewId: string; audio: string }) => void;
  end_interview: (payload: { interviewId: string }) => void;
}

/**
 * useInterviewStream manages the Socket.IO connection between the interview
 * room and the Nest.js WebSocket gateway at /interview-stream.
 *
 * It handles:
 *  - Lazy socket initialization (socket is only created once per hook mount)
 *  - Authentication via Clerk JWT passed in the handshake auth object
 *  - Exposing `startInterview`, `sendAudioChunk`, and `endInterview` actions
 *  - Forwarding incoming `audio_out` frames to a caller-supplied callback
 *
 * @param interviewId    UUID of the active Interview record
 * @param onAudioOut     Called with each base64 PCM16 audio delta from the AI
 */
export function useInterviewStream(
  interviewId: string,
  onAudioOut?: (audioBase64: string) => void,
) {
  const { getToken } = useAuth();

  const socketRef = useRef<Socket<
    ServerToClientEvents,
    ClientToServerEvents
  > | null>(null);

  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  // -----------------------------------------------------------------------
  // Socket lifecycle
  // -----------------------------------------------------------------------

  useEffect(() => {
    let socket: Socket<ServerToClientEvents, ClientToServerEvents>;

    const init = async () => {
      const token = await getToken();
      if (!token) {
        setError("No Clerk session token available");
        setStatus("error");
        return;
      }

      setStatus("connecting");

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

      socket = io(`${backendUrl}/interview-stream`, {
        auth: { token },
        transports: ["websocket"], // avoid polling fallback for lower latency
        reconnectionAttempts: 3,
        reconnectionDelay: 1500,
      });

      socketRef.current = socket;

      socket.on("connect", () => {
        console.log(
          `[useInterviewStream] Connected (socketId=${socket.id}, interviewId=${interviewId})`,
        );
        setStatus("connected");
        setError(null);
      });

      socket.on("connect_error", (err) => {
        console.error("[useInterviewStream] Connection error:", err.message);
        setError(err.message);
        setStatus("error");
      });

      socket.on("disconnect", (reason) => {
        console.log(`[useInterviewStream] Disconnected — reason: ${reason}`);
        setStatus("disconnected");
      });

      // Incoming audio delta from the AI (base64 PCM16)
      socket.on("audio_out", ({ audio }) => {
        onAudioOut?.(audio);
      });
    };

    init().catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[useInterviewStream] Init failed:", message);
      setError(message);
      setStatus("error");
    });

    return () => {
      // Cleanup on unmount — disconnect gracefully
      if (socketRef.current?.connected) {
        socketRef.current.emit("end_interview", { interviewId });
      }
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interviewId]);

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /** Sends `start_interview` to the gateway, triggering OpenAI connection. */
  const startInterview = useCallback(() => {
    if (!socketRef.current?.connected) {
      console.warn("[useInterviewStream] Cannot start — socket not connected");
      return;
    }
    console.log(
      `[useInterviewStream] Emitting start_interview (interviewId=${interviewId})`,
    );
    socketRef.current.emit("start_interview", { interviewId });
  }, [interviewId]);

  /**
   * Forwards a raw audio buffer from the browser microphone to the gateway.
   * The buffer is base64-encoded here before transmission.
   *
   * @param buffer  Raw PCM16 audio data captured from MediaRecorder / AudioWorklet
   */
  const sendAudioChunk = useCallback(
    (buffer: ArrayBuffer) => {
      if (!socketRef.current?.connected) return;

      const bytes = new Uint8Array(buffer);
      let binary = "";
      bytes.forEach((b) => (binary += String.fromCharCode(b)));
      const audioBase64 = btoa(binary);

      socketRef.current.emit("audio_in", { interviewId, audio: audioBase64 });
    },
    [interviewId],
  );

  /** Sends `end_interview` and resets connection state. */
  const endInterview = useCallback(() => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit("end_interview", { interviewId });
    socketRef.current.disconnect();
    socketRef.current = null;
    setStatus("disconnected");
  }, [interviewId]);

  return { status, error, startInterview, sendAudioChunk, endInterview };
}
