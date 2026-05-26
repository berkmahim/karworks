"use client";

import { OrganizationProfile } from "@clerk/nextjs";

export default function RecruiterTeamPage() {
  return (
    <div className="flex flex-col gap-6">
      <section className="border-b border-border pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Team
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          Organization seats and roles
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Clerk manages invitations, members, and organization roles. Admin-only
          backend operations use the active organization role from the session
          token.
        </p>
      </section>

      <div className="kw-auth-card">
        <OrganizationProfile
          routing="hash"
          appearance={{
            elements: {
              rootBox: "w-full",
              cardBox: "w-full border border-border bg-card shadow-none",
            },
          }}
        />
      </div>
    </div>
  );
}
