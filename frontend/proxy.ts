import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Defines which routes require an authenticated Clerk session.
 * Unauthenticated requests to these paths are redirected to Clerk's sign-in.
 *
 * Note: In Next.js 16+ this file is named `proxy.ts` (was `middleware.ts`).
 */
const isProtectedRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/interview(.*)",
]);

export const proxy = clerkMiddleware(async (auth, request) => {
  if (isProtectedRoute(request)) {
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
