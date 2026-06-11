import { BrainCircuit } from "lucide-react";
export default function AuthRedirectLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      {" "}
      <div className="flex flex-col items-center gap-4 text-center">
        {" "}
        <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-primary/20 bg-primary/10">
          {" "}
          <BrainCircuit className="h-6 w-6 text-primary" />{" "}
        </div>{" "}
        <div>
          {" "}
          <h1 className="text-xl font-semibold tracking-tight">
            {" "}
            Opening your workspace{" "}
          </h1>{" "}
          <p className="mt-2 text-sm text-muted-foreground">
            {" "}
            We&apos;re checking your account role and routing you to the right
            dashboard.{" "}
          </p>{" "}
        </div>{" "}
      </div>{" "}
    </main>
  );
}
