"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useUser, useAuth } from "@clerk/nextjs";
import { ConversationProvider } from "@elevenlabs/react";
import { getUserRole } from "@/lib/user";
import {
  fetchUserProfile,
  fetchCvAnalysis,
  fetchInterviewById,
  buildDynamicVariables,
  type UserProfile,
  type CvAnalysis,
  type InterviewSession,
} from "@/lib/api";
import { InterviewRoom } from "@/components/interview/interview-room"; /** * InterviewRoomPage — wraps the interactive room in the ElevenLabs * ConversationProvider context required by useConversation. * * Responsibilities: * 1. RBAC guard — only CANDIDATEs may enter the interview room * 2. Fetch the candidate's profile and build ElevenLabs dynamicVariables * so the AI agent is contextualised with the user's tech stack, role, etc. */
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
  // RBAC — only CANDIDATEs may enter the interview room
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);
  // Fetch candidate profile + CV analysis to build dynamic variables for ElevenLabs.
  // Both calls run in parallel — the CV analysis is injected so the AI can
  // ruthlessly target declared weaknesses in the live conversation.
  useEffect(() => {
    if (!isLoaded || !user) return;
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || cancelled) return;
      const [p, cv, s] = await Promise.all([
        fetchUserProfile(user.id, token),
        fetchCvAnalysis(token),
        fetchInterviewById(interviewId, token),
      ]);
      if (!cancelled) {
        setProfile(p);
        setCvAnalysis(cv);
        setSession(s);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, getToken, interviewId]);
  const dynamicVariables = buildDynamicVariables(profile, cvAnalysis, session);
  return (
    <ConversationProvider>
      {" "}
      <InterviewRoom
        interviewId={interviewId}
        category={session?.category}
        dynamicVariables={dynamicVariables}
      />{" "}
    </ConversationProvider>
  );
}
