import type { MessageKey } from "@/lib/i18n";

export type OnboardingRole = "CANDIDATE" | "RECRUITER";

export interface OnboardingStep {
  /**
   * CSS selector for the element to spotlight, or `null` for a centered intro
   * popover with no highlighted element. Steps whose target isn't in the DOM
   * are filtered out at runtime so a conditionally-rendered control never
   * breaks the tour.
   */
  target: string | null;
  titleKey: MessageKey;
  descKey: MessageKey;
}

const CANDIDATE_STEPS: OnboardingStep[] = [
  {
    target: null,
    titleKey: "onboarding.candidate.welcome.title",
    descKey: "onboarding.candidate.welcome.desc",
  },
  {
    target: '[data-tour="start-interview"]',
    titleKey: "onboarding.candidate.start.title",
    descKey: "onboarding.candidate.start.desc",
  },
  {
    target: '[data-tour="nav-growth"]',
    titleKey: "onboarding.candidate.growth.title",
    descKey: "onboarding.candidate.growth.desc",
  },
  {
    target: '[data-tour="nav-cv"]',
    titleKey: "onboarding.candidate.cv.title",
    descKey: "onboarding.candidate.cv.desc",
  },
  {
    target: '[data-tour="nav-history"]',
    titleKey: "onboarding.candidate.history.title",
    descKey: "onboarding.candidate.history.desc",
  },
  {
    target: '[data-tour="nav-settings"]',
    titleKey: "onboarding.candidate.settings.title",
    descKey: "onboarding.candidate.settings.desc",
  },
];

const RECRUITER_STEPS: OnboardingStep[] = [
  {
    target: null,
    titleKey: "onboarding.recruiter.welcome.title",
    descKey: "onboarding.recruiter.welcome.desc",
  },
  {
    target: '[data-tour="org-switcher"]',
    titleKey: "onboarding.recruiter.org.title",
    descKey: "onboarding.recruiter.org.desc",
  },
  {
    target: '[data-tour="nav-jobs"]',
    titleKey: "onboarding.recruiter.jobs.title",
    descKey: "onboarding.recruiter.jobs.desc",
  },
  {
    target: '[data-tour="nav-candidates"]',
    titleKey: "onboarding.recruiter.candidates.title",
    descKey: "onboarding.recruiter.candidates.desc",
  },
  {
    target: '[data-tour="nav-templates"]',
    titleKey: "onboarding.recruiter.templates.title",
    descKey: "onboarding.recruiter.templates.desc",
  },
  {
    target: '[data-tour="nav-team"]',
    titleKey: "onboarding.recruiter.team.title",
    descKey: "onboarding.recruiter.team.desc",
  },
];

/** Ordered tour steps for a role. */
export function onboardingSteps(role: OnboardingRole): OnboardingStep[] {
  return role === "RECRUITER" ? RECRUITER_STEPS : CANDIDATE_STEPS;
}
