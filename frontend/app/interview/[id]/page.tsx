"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import { ConversationProvider } from "@elevenlabs/react";
import { Loader2, RefreshCw } from "lucide-react";
import { InterviewRoom } from "@/components/interview/interview-room";
import { Button } from "@/components/ui/button";
import {
  buildDynamicVariables,
  fetchCvAnalysis,
  fetchUserProfile,
  prepareInterviewRoom,
  type CvAnalysis,
  type InterviewSession,
  type UserProfile,
} from "@/lib/api";
import { getUserRole } from "@/lib/user";

/**
 * Authenticated live-room entry point. The room is not mounted until the
 * backend has prepared its authoritative question plan and all candidate
 * context needed by the ElevenLabs dynamic-variable contract has loaded.
 */
export default function InterviewRoomPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();
  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [cvAnalysis, setCvAnalysis] = useState<CvAnalysis | null>(null);
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [preparationError, setPreparationError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  useEffect(() => {
    if (!isLoaded || !user || getUserRole(user) === "RECRUITER") return;
    let cancelled = false;
    setPreparationError(null);
    setSession(null);

    void (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("Authentication is required.");
        const [loadedProfile, loadedCv, preparedSession] = await Promise.all([
          fetchUserProfile(user.id, token),
          fetchCvAnalysis(token),
          prepareInterviewRoom(interviewId, token),
        ]);
        if (cancelled) return;
        if (!loadedProfile) {
          throw new Error("Candidate profile is not ready.");
        }
        setProfile(loadedProfile);
        setCvAnalysis(loadedCv);
        setSession(preparedSession);
      } catch (error) {
        if (cancelled) return;
        setPreparationError(
          error instanceof Error
            ? error.message
            : "The interview room could not be prepared.",
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [getToken, interviewId, isLoaded, retryNonce, user]);

  if (preparationError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md rounded-sm border border-destructive/30 bg-card p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">
            Room preparation failed
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {preparationError}
          </p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => setRetryNonce((current) => current + 1)}
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      </main>
    );
  }

  if (!profile || !session) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          Preparing interview
        </div>
      </main>
    );
  }

  const dynamicVariables = buildDynamicVariables(profile, cvAnalysis, session);

  return (
    <ConversationProvider>
      <InterviewRoom
        interviewId={interviewId}
        category={session.category}
        dynamicVariables={dynamicVariables}
      />
    </ConversationProvider>
  );
}
