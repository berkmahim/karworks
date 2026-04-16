"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { ConversationProvider } from "@elevenlabs/react";
import { getUserRole } from "@/lib/user";
import { InterviewRoom } from "@/components/interview/interview-room";

/**
 * InterviewRoomPage — wraps the interactive room in the ElevenLabs
 * ConversationProvider context required by useConversation.
 *
 * RBAC guard runs here (server redirect is not possible in a client component,
 * so we use useEffect + router.replace).
 */
export default function InterviewRoomPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoaded } = useUser();

  const interviewId = Array.isArray(params.id)
    ? params.id[0]
    : (params.id as string);

  // RBAC — only CANDIDATEs may enter the interview room
  useEffect(() => {
    if (!isLoaded) return;
    if (getUserRole(user) === "RECRUITER") router.replace("/recruiter");
  }, [isLoaded, user, router]);

  return (
    <ConversationProvider>
      <InterviewRoom interviewId={interviewId} />
    </ConversationProvider>
  );
}
