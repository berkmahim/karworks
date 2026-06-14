"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { useSignIn } from "@clerk/react/legacy";
import { Loader2, LockKeyhole, Mail } from "lucide-react";

const OAUTH_COMPLETE_URL = "/auth/redirect";
const OAUTH_CALLBACK_URL = "/sso-callback";

/**
 * Signs users in with email + password in a single submit via Clerk's headless
 * `useSignIn()` (avoids the mounted <SignIn /> two-step password screen).
 * Styled in the editorial marketing language: bone paper, ink, terracotta.
 */
export function PasswordSignInForm() {
  const router = useRouter();
  const { isLoaded, signIn, setActive } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);

  const handlePasswordSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isLoaded || !signIn || !setActive) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await signIn.create({
        strategy: "password",
        identifier: email.trim(),
        password,
      });
      if (result.status === "complete" && result.createdSessionId) {
        await setActive({ session: result.createdSessionId });
        router.replace(OAUTH_COMPLETE_URL);
        return;
      }
      setError(
        "This account needs an additional verification step. Please use Google, LinkedIn, or reset your password.",
      );
    } catch (err) {
      setError(readClerkError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOAuth = async (strategy: "oauth_google" | "oauth_linkedin") => {
    if (!isLoaded || !signIn) return;
    setError(null);
    setOauthLoading(strategy);
    try {
      await signIn.authenticateWithRedirect({
        strategy,
        redirectUrl: OAUTH_CALLBACK_URL,
        redirectUrlComplete: OAUTH_COMPLETE_URL,
      });
    } catch (err) {
      setError(readClerkError(err));
      setOauthLoading(null);
    }
  };

  const disabled = !isLoaded || isSubmitting || Boolean(oauthLoading);
  const oauthClass =
    "inline-flex h-11 items-center justify-center gap-2.5 rounded-[2px] border border-[#1A1714]/20 bg-[#FBFAF4] px-4 text-sm font-medium text-[#1A1714] transition hover:border-[#1A1714]/40 hover:bg-[#EFEBDF] disabled:cursor-not-allowed disabled:opacity-55";
  const fieldClass =
    "flex h-11 items-center gap-2 rounded-[2px] border border-[#1A1714]/25 bg-white px-3 transition focus-within:border-[#BE4A24] focus-within:ring-2 focus-within:ring-[#BE4A24]/20";

  return (
    <div className="space-y-5">
      <div className="grid gap-3">
        <button
          type="button"
          onClick={() => handleOAuth("oauth_google")}
          disabled={disabled}
          className={oauthClass}
        >
          {oauthLoading === "oauth_google" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className="font-mono text-sm font-semibold" aria-hidden>
              G
            </span>
          )}
          Continue with Google
        </button>
        <button
          type="button"
          onClick={() => handleOAuth("oauth_linkedin")}
          disabled={disabled}
          className={oauthClass}
        >
          {oauthLoading === "oauth_linkedin" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className="font-mono text-sm font-semibold" aria-hidden>
              in
            </span>
          )}
          Continue with LinkedIn
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-[#1A1714]/15" />
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#1A1714]/45">
          or
        </span>
        <div className="h-px flex-1 bg-[#1A1714]/15" />
      </div>

      <form className="space-y-4" onSubmit={handlePasswordSignIn}>
        <label className="block space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1A1714]/60">
            Email
          </span>
          <span className={fieldClass}>
            <Mail className="h-4 w-4 text-[#1A1714]/40" />
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-[#1A1714] outline-none placeholder:text-[#1A1714]/35"
              placeholder="you@example.com"
            />
          </span>
        </label>
        <label className="block space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1A1714]/60">
            Password
          </span>
          <span className={fieldClass}>
            <LockKeyhole className="h-4 w-4 text-[#1A1714]/40" />
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-[#1A1714] outline-none placeholder:text-[#1A1714]/35"
              placeholder="Enter your password"
            />
          </span>
        </label>
        {error ? (
          <div className="rounded-[2px] border border-[#BE4A24]/30 bg-[#BE4A24]/8 px-3 py-2 text-sm leading-5 text-[#9A3A1C]">
            {error}
          </div>
        ) : null}
        <button
          type="submit"
          disabled={disabled}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[2px] bg-[#1A1714] text-sm font-medium text-[#F4F1E8] transition hover:bg-[#BE4A24] disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Sign in
        </button>
      </form>
    </div>
  );
}

function readClerkError(error: unknown): string {
  if (isClerkAPIResponseError(error)) {
    return (
      error.errors[0]?.longMessage ??
      error.errors[0]?.message ??
      "Unable to sign in with those credentials."
    );
  }
  if (error instanceof Error) return error.message;
  return "Unable to sign in right now. Please try again.";
}
