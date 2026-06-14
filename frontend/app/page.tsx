import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { displaySerif } from "@/lib/fonts";
import { LandingContent } from "@/components/landing/landing-content";

/**
 * Index route. Signed-in users never see the marketing page (its sign-in /
 * sign-up CTAs error against an active session) — they're routed through
 * /auth/redirect, which sends RECRUITER → /recruiter, CANDIDATE → /dashboard,
 * and role-less accounts → /onboarding. Signed-out visitors get the landing.
 */
export default async function LandingPage() {
  const { userId } = await auth();
  if (userId) redirect("/auth/redirect");
  return <LandingContent fontClass={displaySerif.variable} />;
}
