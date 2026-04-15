import { ProfileSetupForm } from "@/components/profile/profile-setup-form";

/**
 * ProfileSetupPage — thin server wrapper around the profile form.
 * Protected by proxy.ts (requires auth). The form itself is a client
 * component to support controlled inputs and tag management.
 */
export default function ProfileSetupPage() {
  return (
    <main className="min-h-screen bg-black flex flex-col items-center justify-center px-4 py-12">
      {/* Subtle dot grid backdrop */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "radial-gradient(circle, hsl(var(--foreground)/1) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />
      <div className="relative z-10 w-full max-w-xl">
        <ProfileSetupForm />
      </div>
    </main>
  );
}
