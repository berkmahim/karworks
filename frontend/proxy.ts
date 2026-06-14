import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Route protection rules:
 * - /dashboard/*  — candidate-facing, requires auth
 * - /interview/*  — live interview room, requires auth
 * - /recruiter/*  — company-facing, requires auth
 *
 * /sign-in and /sign-up are implicitly public (not matched below).
 *
 * Note: In Next.js 16+ this file is named `proxy.ts` (was `middleware.ts`).
 */
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/interview(.*)",
  "/recruiter(.*)",
  "/onboarding(.*)",
  "/profile(.*)",
  "/reports(.*)",
  "/interviews(.*)",
  "/jobs(.*)",
  "/billing(.*)",
  "/settings(.*)",
  "/resume-analysis(.*)",
  "/auth/redirect",
]);

const isPublicApplyRoute = createRouteMatcher([
  "/interview/sequential/setup",
]);

export const proxy = clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request) && !isPublicApplyRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
