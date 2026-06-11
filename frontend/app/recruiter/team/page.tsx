"use client";
import { useEffect, useState } from "react";
import { OrganizationProfile, useAuth } from "@clerk/nextjs";
import { AlertTriangle, Users } from "lucide-react";
import { InfoHint } from "@/components/ui/info-hint";
import {
  fetchRecruiterOrgSettings,
  type RecruiterOrgSettings,
} from "@/lib/api";
export default function RecruiterTeamPage() {
  const { getToken } = useAuth();
  const [settings, setSettings] = useState<RecruiterOrgSettings | null>(null);
  useEffect(() => {
    let alive = true;
    void getToken().then(async (token) => {
      if (!token) return;
      const next = await fetchRecruiterOrgSettings(token);
      if (alive) setSettings(next);
    });
    return () => {
      alive = false;
    };
  }, [getToken]);
  const limit = settings?.seatLimit ?? null;
  const used = settings?.seatsUsed ?? 0;
  const overLimit = limit !== null && used >= limit;
  return (
    <div className="flex flex-col gap-6">
      {" "}
      <section className="border-b border-border pb-6">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {" "}
          Team{" "}
        </p>{" "}
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          Organization seats and roles{" "}
        </h1>{" "}
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {" "}
          Clerk manages invitations, members, and organization roles. Admin-only
          backend operations use the active organization role from the session
          token.{" "}
        </p>{" "}
      </section>{" "}
      <section className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(280px,0.45fr)]">
        {" "}
        <div className="rounded-sm border border-border bg-card p-5">
          {" "}
          <div className="flex items-center gap-3">
            {" "}
            <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-primary/20 bg-primary/10 text-primary">
              {" "}
              <Users className="h-4 w-4" />{" "}
            </div>{" "}
            <div>
              {" "}
              <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                {" "}
                Seat usage{" "}
                <InfoHint content="The number of active members in this organization versus your configured seat limit. Counts are synced from Clerk membership webhooks. This is a soft limit — invites are never blocked." />{" "}
              </p>{" "}
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {" "}
                {used}{" "}
                <span className="text-base font-normal text-muted-foreground">
                  {" "}
                  of {limit ?? "unlimited"}{" "}
                </span>{" "}
              </p>{" "}
            </div>{" "}
          </div>{" "}
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {" "}
            Seat usage is synced from Clerk organization membership webhooks.
            Limits are advisory for this milestone; Clerk still owns
            invites.{" "}
          </p>{" "}
        </div>{" "}
        {overLimit && (
          <div className="rounded-sm border border-amber-400/30 bg-amber-400/10 p-5 text-amber-100">
            {" "}
            <div className="flex items-center gap-2 text-sm font-semibold">
              {" "}
              <AlertTriangle className="h-4 w-4" /> Seat limit reached{" "}
            </div>{" "}
            <p className="mt-2 text-sm leading-6 text-amber-100/80">
              {" "}
              This organization has reached its configured soft seat limit.
              Review active members before inviting more teammates.{" "}
            </p>{" "}
          </div>
        )}{" "}
      </section>{" "}
      <div className="kw-auth-card">
        {" "}
        <OrganizationProfile
          routing="hash"
          appearance={{
            elements: {
              rootBox: "w-full",
              cardBox: "w-full border border-border bg-card shadow-none",
            },
          }}
        />{" "}
      </div>{" "}
    </div>
  );
}
