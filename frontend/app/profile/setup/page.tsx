import { TopNav } from "@/components/layout/top-nav";
import { ProfileSetupForm } from "@/components/profile/profile-setup-form";

export default function ProfileSetupPage() {
  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <main className="flex flex-col items-center px-4 py-12">
        <div className="pointer-events-none fixed inset-0 opacity-[0.02]" aria-hidden
          style={{
            backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 w-full max-w-xl">
          <ProfileSetupForm />
        </div>
      </main>
    </div>
  );
}
