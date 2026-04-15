"use server";

import { clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

type Role = "CANDIDATE" | "RECRUITER";

/**
 * setUserRole is the Server Action invoked when a user picks their platform
 * role on the onboarding page.
 *
 * It performs three operations atomically from the server:
 *  1. Verifies the current session is active (guards against direct POST calls)
 *  2. Writes `publicMetadata.role` to Clerk so the JWT carries the role claim
 *  3. Upserts the user record in our Postgres DB via the backend REST API —
 *     creates the row if this is their first login, updates the role otherwise
 *
 * On success the user is redirected to the correct dashboard based on role.
 * Errors are thrown so the client's useFormState / useTransition can display them.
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
  //    The Server Action runs on the Next.js server so it can call the backend
  //    directly via the internal URL without going through the browser.
  const backendUrl =
    process.env.NEXT_PUBLIC_BACKEND_URL ?? "http://localhost:3000";

  // Retrieve a fresh Clerk session token to authenticate the backend call
  const { getToken } = await import("@clerk/nextjs/server").then((m) =>
    m.auth()
  );
  const token = await getToken();

  const primaryEmail = user.emailAddresses.find(
    (e) => e.id === user.primaryEmailAddressId,
  )?.emailAddress ?? user.emailAddresses[0]?.emailAddress;

  // Try to create first; if the user already exists (409) fall back to PATCH
  const createRes = await fetch(`${backendUrl}/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ id: user.id, email: primaryEmail, role }),
  });

  if (!createRes.ok && createRes.status !== 409) {
    const body = await createRes.text();
    throw new Error(`Failed to sync user to DB: ${createRes.status} ${body}`);
  }

  if (createRes.status === 409) {
    // User already in DB — just update the role
    const patchRes = await fetch(`${backendUrl}/users/${user.id}/role`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role }),
    });

    if (!patchRes.ok) {
      const body = await patchRes.text();
      throw new Error(`Failed to update user role in DB: ${patchRes.status} ${body}`);
    }
  }

  // 3. Redirect to the correct dashboard
  redirect(role === "RECRUITER" ? "/recruiter" : "/dashboard");
}
