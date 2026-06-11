"use client";
import { Button } from "@/components/ui/button";
interface LinkedInShareButtonProps {
  interviewId: string;
}
function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {" "}
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z" />{" "}
    </svg>
  );
} /** * Opens the LinkedIn share dialog pre-populated with a link to the public * share page for this interview. The candidate types their own caption in the * LinkedIn UI — we only seed the URL, since LinkedIn ignores any prefilled * `text` parameter for share-offsite anyway. */
export function LinkedInShareButton({ interviewId }: LinkedInShareButtonProps) {
  const handleClick = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const shareUrl = `${origin}/share/interview/${interviewId}`;
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`;
    window.open(
      linkedInUrl,
      "_blank",
      "noopener,noreferrer,width=720,height=640",
    );
  };
  return (
    <Button
      onClick={handleClick}
      size="sm"
      className="gap-2 bg-[#0a66c2] text-white hover:bg-[#004182]"
    >
      {" "}
      <LinkedInIcon className="h-3.5 w-3.5" /> Share on LinkedIn</Button>
  );
}
