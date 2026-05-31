"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@clerk/nextjs";
import { io, type Socket } from "socket.io-client";
import type { NotificationItem } from "@/lib/api";

interface ServerToClientEvents {
  "notification:new": (payload: NotificationItem) => void;
  "notification:unread": (payload: { unread: number }) => void;
  "interview:status": (payload: {
    interviewId: string;
    status: string;
    evaluationStatus?: string;
  }) => void;
}

type ClientToServerEvents = Record<string, never>;

type RealtimeSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const RealtimeContext = createContext<RealtimeSocket | null>(null);

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

/**
 * Owns the single authenticated Socket.IO connection used by header
 * notifications and live status updates. The connection degrades safely:
 * when a user is signed out or token retrieval fails, consumers keep using
 * their existing REST fallback fetches.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { getToken, isSignedIn } = useAuth();
  const [socket, setSocket] = useState<RealtimeSocket | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeSocket: RealtimeSocket | null = null;

    async function connect() {
      if (!isSignedIn) {
        setSocket(null);
        return;
      }
      const token = await getToken();
      if (!token || cancelled) return;

      activeSocket = io(`${BACKEND_URL}/realtime`, {
        auth: { token },
        transports: ["websocket", "polling"],
        withCredentials: true,
      });
      setSocket(activeSocket);
    }

    void connect();

    return () => {
      cancelled = true;
      activeSocket?.disconnect();
      setSocket(null);
    };
  }, [getToken, isSignedIn]);

  const value = useMemo(() => socket, [socket]);

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtimeSocket() {
  return useContext(RealtimeContext);
}
