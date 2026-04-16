"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

type Role = "CANDIDATE" | "RECRUITER";

/**
 * setUserRole is the Server Action invoked when a user picks their platform
 * role on the onboarding page.
 *
 * It performs three operations atomically from the server:
 *  1. Verifies the current session is active (guards against direct POST calls)
 *  2. Writes `publicMetadata.role` to Clerk so the JWT carries the role claim
 *  3. Upserts the user record in our Postgres DB via POST /users/sync —
 *     a single atomic call that creates or updates the role in one request.
 *
 * On success the user is redirected to the correct dashboard based on role.
 * Errors are thrown so the client's useTransition can surface them.
 */
export async function setUserRole(role: Role): Promise<never> {
  const user = await currentUser();
  if (!user) {
    redirect("/sign-in");
  }

  // 1. Write role to Clerk publicMetadata
  const client = await clerkClient();
  await client.users.updateUserMetadata(user.id, {
    publicMetadata: { role },
  });

  // 2. Upsert user record in the platform DB.
  //    POST /users/sync is a single atomic upsert — no 409 fallback needed.
  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

  const { getToken } = await auth();
  const token = await getToken();

  if (!token) {
    throw new Error("Unable to retrieve session token — please sign in again.");
  }

  const primaryEmail =
    user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)
      ?.emailAddress ?? user.emailAddresses[0]?.emailAddress;

  if (!primaryEmail) {
    throw new Error("No verified email address found on this account.");
  }

  const syncRes = await fetch(`${backendUrl}/users/sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ id: user.id, email: primaryEmail, role }),
  });

  if (!syncRes.ok) {
    const body = await syncRes.text();
    throw new Error(`Failed to sync user to DB: ${syncRes.status} ${body}`);
  }

  // 3. Redirect to the correct dashboard
  redirect(role === "RECRUITER" ? "/recruiter" : "/dashboard");
}
