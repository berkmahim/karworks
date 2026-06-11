import { BrainCircuit } from "lucide-react"; /** * Onboarding route fallback UI. * * Shown while the server layout resolves Clerk's `currentUser()` after the * `afterSignUpUrl` redirect. Without this, the browser paints a blank * unstyled document until the async boundary resolves — which is perceived * as a "black screen" hang immediately post-sign-up. */
export default function OnboardingLoading() {
  return (
    <main className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      {" "}
      <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-2xl">
        {" "}
        <div className="flex items-center justify-center w-12 h-12 rounded-sm bg-primary/10 border border-primary/20 ">
          {" "}
          <BrainCircuit className="w-6 h-6 text-primary" />{" "}
        </div>{" "}
        <div className="flex flex-col items-center gap-2 text-center">
          {" "}
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {" "}
            Preparing your workspace{" "}
          </h1>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Hang tight — we&apos;re finalising your account setup.{" "}
          </p>{" "}
        </div>{" "}
        <div className="flex items-center gap-1.5">
          {" "}
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]" />{" "}
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]" />{" "}
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />{" "}
        </div>{" "}
      </div>{" "}
    </main>
  );
}
