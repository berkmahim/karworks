/**
 * Credit pricing — the single source of truth for what actions cost and what
 * new users start with. Charged once per interview/feature (not per run).
 * Decoupled from currency so a future Stripe price tier can map money →
 * credits without touching call sites. Tune freely.
 */
export const CREDIT_COSTS = {
  /**
   * Start a standalone interview — technical, HR, behavioural, OR live-coding.
   * All single interviews cost the same; live-coding is billed once at start,
   * not per code run.
   */
  INTERVIEW_START: 1,
  /** Start a multi-stage sequential pipeline (HR → technical → coding). */
  SEQUENTIAL_START: 3,
  /** Deep CV analysis / regenerate. */
  CV_ANALYSIS: 1,
  /** A recruiter copilot summary or job shortlist (the "any other feature" rate). */
  COPILOT: 1,
} as const;

export type CreditAction = keyof typeof CREDIT_COSTS;

/** Credits granted automatically the first time a user's wallet is created. */
export const SIGNUP_GRANT_CREDITS = 50;
