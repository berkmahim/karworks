"use client";
import { CreateOrganization } from "@clerk/nextjs";
import { Building2 } from "lucide-react"; /** * Shown to a recruiter who has no active Clerk Organization. The whole * recruiter panel is tenant-scoped (`RecruiterGuard` requires `orgId`), so * without an org every API call 403s and the dashboard would otherwise render * as a silent, empty shell. This turns that dead-end into a clear next step: * create an organization, then the panel populates. */
export function OrgRequired() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-6 py-12 text-center">
      {" "}
      <div className="flex h-14 w-14 items-center justify-center rounded-sm border border-primary/25 bg-primary/10 text-primary">
        {" "}
        <Building2 className="h-6 w-6" />{" "}
      </div>{" "}
      <div>
        {" "}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {" "}
          Create your organization{" "}
        </h1>{" "}
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {" "}
          The recruiter panel is scoped to a company. Create an organization to
          start posting jobs and reviewing candidates — everyone you invite
          shares the same talent pool, isolated from other companies.{" "}
        </p>{" "}
      </div>{" "}
      <CreateOrganization
        afterCreateOrganizationUrl="/recruiter"
        skipInvitationScreen
        appearance={{
          elements: { rootBox: "w-full", cardBox: "w-full mx-auto" },
        }}
      />{" "}
    </div>
  );
}
