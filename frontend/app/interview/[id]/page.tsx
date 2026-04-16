"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useUser, useAuth } from "@clerk/nextjs";
import { ConversationProvider } from "@elevenlabs/react";
import { getUserRole } from "@/lib/user";
import { fetchUserProfile, buildDynamicVariables, type UserProfile } from "@/lib/api";
import { InterviewRoom } from "@/components/interview/interview-room";

/**
 * InterviewRoomPage — wraps the interactive room in the ElevenLabs
 * ConversationProvider context required by useConversation.
 *
 * Responsibilities:
 *  1. RBAC guard — only CANDIDATEs may enter the interview room
 *  2. Fetch the candidate's profile and build ElevenLabs dynamicVariables
 *     so the AI agent is contextualised with the user's tech stack, role, etc.
 */
export default function InterviewRoomPage() {
  const params  = useParams();
  const router  = useRouter();
  const { user, isLoaded } = useUser();
  const { getToken } = useAuth();

  const interviewId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  const [profile, setProfile] = useState<UserProfile | null>(null);

  // RBAC — only CANDIDATEs may enter the interview room
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  // Fetch candidate profile to build dynamic variables for ElevenLabs
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;

    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      const p = await fetchUserProfile(user.id, token);
      if (!cancelled) setProfile(p);
    })();

    return () => { cancelled = true; };
  }, [isLoaded, user, getToken]);

  const dynamicVariables = buildDynamicVariables(profile);

  return (
    <ConversationProvider>
      <InterviewRoom
        interviewId={interviewId}
        dynamicVariables={dynamicVariables}
      />
    </ConversationProvider>
  );
}
