"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { isClerkAPIResponseError } from "@clerk/nextjs/errors";
import { useSignIn } from "@clerk/react/legacy";
import { Loader2, LockKeyhole, Mail } from "lucide-react";
const OAUTH_COMPLETE_URL = "/auth/redirect";
const OAUTH_CALLBACK_URL =
  "/sso-callback"; /** * PasswordSignInForm signs users in with email + password in a single submit. * * The mounted Clerk <SignIn /> component uses path-based internal steps such * as `/sign-in/factor-one` for password auth. That is technically correct, but * it looked like the app was asking for the password twice. This component * uses Clerk's headless `useSignIn()` API so the password factor is submitted * immediately with the identifier. */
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
  return (
    <div className="space-y-5">
      {" "}
      <div className="grid gap-3">
        {" "}
        <button
          type="button"
          onClick={() => handleOAuth("oauth_google")}
          disabled={disabled}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-zinc-100 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {" "}
          {oauthLoading === "oauth_google" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className="text-sm font-semibold" aria-hidden>
              {" "}
              G{" "}
            </span>
          )}{" "}
          Sign in with Google{" "}
        </button>{" "}
        <button
          type="button"
          onClick={() => handleOAuth("oauth_linkedin")}
          disabled={disabled}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-sm border border-white/10 bg-white/[0.04] px-4 text-sm font-medium text-zinc-100 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {" "}
          {oauthLoading === "oauth_linkedin" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className="text-sm font-semibold" aria-hidden>
              {" "}
              in{" "}
            </span>
          )}{" "}
          Sign in with LinkedIn{" "}
        </button>{" "}
      </div>{" "}
      <div className="flex items-center gap-3">
        {" "}
        <div className="h-px flex-1 bg-white/10" />{" "}
        <span className="text-xs font-medium text-zinc-400">or</span>{" "}
        <div className="h-px flex-1 bg-white/10" />{" "}
      </div>{" "}
      <form className="space-y-4" onSubmit={handlePasswordSignIn}>
        {" "}
        <label className="block space-y-2">
          {" "}
          <span className="text-xs font-medium text-zinc-300">Email</span>{" "}
          <span className="flex h-11 items-center gap-2 rounded-sm border border-white/10 bg-zinc-950/80 px-3 transition focus-within:border-emerald-300/50 focus-within:ring-2 focus-within:ring-emerald-400/20">
            {" "}
            <Mail className="h-4 w-4 text-zinc-500" />{" "}
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-zinc-50 outline-none placeholder:text-zinc-500"
              placeholder="you@example.com"
            />{" "}
          </span>{" "}
        </label>{" "}
        <label className="block space-y-2">
          {" "}
          <span className="text-xs font-medium text-zinc-300">
            Password
          </span>{" "}
          <span className="flex h-11 items-center gap-2 rounded-sm border border-white/10 bg-zinc-950/80 px-3 transition focus-within:border-emerald-300/50 focus-within:ring-2 focus-within:ring-emerald-400/20">
            {" "}
            <LockKeyhole className="h-4 w-4 text-zinc-500" />{" "}
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-zinc-50 outline-none placeholder:text-zinc-500"
              placeholder="Enter your password"
            />{" "}
          </span>{" "}
        </label>{" "}
        {error ? (
          <div className="rounded-sm border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm leading-5 text-red-100">
            {" "}
            {error}{" "}
          </div>
        ) : null}{" "}
        <button
          type="submit"
          disabled={disabled}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-emerald-400 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {" "}
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : null}{" "}
          Sign in{" "}
        </button>{" "}
      </form>{" "}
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
