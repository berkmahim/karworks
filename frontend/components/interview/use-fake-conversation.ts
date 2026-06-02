"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Deterministic stand-in for `@elevenlabs/react`'s `useConversation`, used ONLY
 * in E2E runs (selected by `use-interview-conversation.ts` when
 * `NEXT_PUBLIC_E2E === "1"`). It drives the interview room through a real
 * connect → scripted transcript → disconnect lifecycle without opening any
 * WebSocket or touching a microphone, so Playwright can exercise the whole
 * room + evaluation handoff with no live voice service.
 *
 * It implements only the surface the room actually consumes: `status`,
 * `isSpeaking`, `mode`, `isMuted`, `startSession`, `endSession`, `setMuted`,
 * plus the `onConnect` / `onMessage` / `onDisconnect` callbacks.
 */
type FakeStatus = "disconnected" | "connecting" | "connected" | "error";
type FakeMode = "speaking" | "listening";

interface FakeConversationOptions {
  onConnect?: (payload: { conversationId: string }) => void;
  onDisconnect?: () => void;
  onMessage?: (payload: { message: string; source: "user" | "ai" }) => void;
  onAudio?: (base64: string) => void;
  [key: string]: unknown;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function useFakeConversation(options: FakeConversationOptions = {}) {
  const [status, setStatus] = useState<FakeStatus>("disconnected");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mode, setMode] = useState<FakeMode>("listening");
  const [isMuted, setIsMuted] = useState(false);
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  const startSession = useCallback(async (): Promise<string> => {
    const conversationId = `e2e-convo-${Date.now()}`;
    setStatus("connecting");
    await delay(120);
    setStatus("connected");
    optionsRef.current.onConnect?.({ conversationId });

    // A tiny scripted exchange so the room renders its speaking/listening
    // states and accumulates a transcript before the candidate ends the call.
    setIsSpeaking(true);
    setMode("speaking");
    optionsRef.current.onMessage?.({
      message: "Tell me about a technical decision you made recently.",
      source: "ai",
    });
    await delay(250);
    setIsSpeaking(false);
    setMode("listening");
    optionsRef.current.onMessage?.({
      message:
        "I chose a queue-backed worker to decouple evaluation from the request path, trading a little latency for reliability.",
      source: "user",
    });
    return conversationId;
  }, []);

  const endSession = useCallback(async (): Promise<void> => {
    setStatus("disconnected");
    setIsSpeaking(false);
    setMode("listening");
    optionsRef.current.onDisconnect?.();
  }, []);

  const setMuted = useCallback((muted: boolean) => setIsMuted(muted), []);

  return {
    status,
    isSpeaking,
    mode,
    isMuted,
    startSession,
    endSession,
    setMuted,
  };
}
