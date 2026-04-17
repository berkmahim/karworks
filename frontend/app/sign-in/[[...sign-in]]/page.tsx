import { SignIn } from "@clerk/nextjs";
import { TopNav } from "@/components/layout/top-nav";

export default function SignInPage() {
  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <main className="flex flex-col items-center justify-center px-4 pt-16 pb-20">
        <div className="pointer-events-none fixed inset-0 opacity-[0.02]" aria-hidden
          style={{
            backgroundImage:
              "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="relative z-10 flex flex-col items-center gap-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              AI Interview Platform
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
              Sign in to your account
            </h1>
          </div>

          <SignIn
            fallbackRedirectUrl="/onboarding"
            appearance={{
              elements: {
                rootBox: "shadow-none",
                card: "bg-card border border-border shadow-sm rounded-xl",
                headerTitle: "hidden",
                headerSubtitle: "hidden",
                socialButtonsBlockButton:
                  "border border-border bg-background text-foreground hover:bg-muted transition-colors",
                formFieldInput:
                  "bg-background border-border text-foreground placeholder:text-muted-foreground",
                footerAction: "text-muted-foreground",
                footerActionLink: "text-foreground hover:text-foreground/80",
              },
            }}
          />
        </div>
      </main>
    </div>
  );
}
