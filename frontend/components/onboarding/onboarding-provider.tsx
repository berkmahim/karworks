"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useAuth } from "@clerk/nextjs";
import { useLanguage } from "@/components/providers/language-provider";
import { updateOnboarding, type OnboardingState } from "@/lib/api";
import { onboardingSteps, type OnboardingRole } from "@/lib/onboarding-steps";
import "driver.js/dist/driver.css";

interface OnboardingContextValue {
  /** Launch the spotlight tour now, regardless of saved state. */
  start: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue>({
  start: () => {},
});

/** Access the onboarding tour controller (e.g. a "Take a tour" button). */
export function useOnboardingTour(): OnboardingContextValue {
  return useContext(OnboardingContext);
}

/**
 * Owns the role-aware spotlight tour (driver.js). It auto-runs once for users
 * who have never seen it (per the server-fetched `initial` state), persists
 * completed/dismissed to the backend so it stays dismissed cross-device, and
 * exposes `start()` so the header can replay it anytime. driver.js is imported
 * dynamically so it never loads during SSR.
 */
export function OnboardingProvider({
  role,
  initial,
  children,
}: {
  role: OnboardingRole;
  initial: OnboardingState;
  children: ReactNode;
}) {
  const { getToken } = useAuth();
  const { t } = useLanguage();
  const runningRef = useRef(false);
  const autoStartedRef = useRef(false);

  const persist = useCallback(
    async (completed: boolean) => {
      try {
        const token = await getToken();
        if (token) {
          await updateOnboarding(
            token,
            completed ? { completed: true } : { dismissed: true },
          );
        }
      } catch {
        // Best-effort: a failed write must never interrupt the user.
      }
    },
    [getToken],
  );

  const run = useCallback(async () => {
    if (typeof document === "undefined" || runningRef.current) return;

    // Only keep steps whose anchor is actually on the page right now.
    const steps = onboardingSteps(role)
      .filter(
        (step) => step.target === null || document.querySelector(step.target),
      )
      .map((step) => ({
        element: step.target ?? undefined,
        popover: { title: t(step.titleKey), description: t(step.descKey) },
      }));
    if (steps.length === 0) return;

    const { driver } = await import("driver.js");
    runningRef.current = true;

    const driverObj = driver({
      popoverClass: "driverjs-theme",
      showProgress: true,
      progressText: t("onboarding.progress"),
      nextBtnText: t("onboarding.next"),
      prevBtnText: t("onboarding.back"),
      doneBtnText: t("onboarding.done"),
      allowClose: true,
      steps,
      onDestroyStarted: () => {
        // Reaching past the final step ⇒ completed; closing earlier ⇒ dismissed.
        const completed = !driverObj.hasNextStep();
        runningRef.current = false;
        void persist(completed);
        driverObj.destroy();
      },
      onDestroyed: () => {
        runningRef.current = false;
      },
    });
    driverObj.drive();
  }, [role, t, persist]);

  // Auto-run once for first-time users, after the shell has painted.
  useEffect(() => {
    if (autoStartedRef.current) return;
    if (initial.completedAt || initial.dismissedAt) return;
    autoStartedRef.current = true;
    const id = window.setTimeout(() => void run(), 600);
    return () => window.clearTimeout(id);
  }, [initial.completedAt, initial.dismissedAt, run]);

  const value = useMemo<OnboardingContextValue>(
    () => ({ start: () => void run() }),
    [run],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}
