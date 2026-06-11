import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { OrgRequired } from "@/components/recruiter/org-required";
import { AtsIntegrationPanel } from "@/components/recruiter/ats-integration-panel";
import { CalendarConnectionsPanel } from "@/components/recruiter/calendar-connections-panel";
import { CreditsPanel } from "@/components/credits/credits-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/info-hint";
import {
  fetchAtsIntegrations,
  fetchCalendarConnections,
  fetchRecruiterOrgSettings,
} from "@/lib/api";
export default async function RecruiterSettingsPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) return <OrgRequired />;
  const token = await getToken();
  const [settings, integrations, calendars] = token
    ? await Promise.all([
        fetchRecruiterOrgSettings(token),
        fetchAtsIntegrations(token),
        fetchCalendarConnections(token),
      ])
    : [null, [], []];
  return (
    <div className="space-y-7">
      {" "}
      <section className="max-w-3xl">
        {" "}
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-primary">
          {" "}
          Enterprise controls{" "}
        </p>{" "}
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
          {" "}
          Recruiter settings{" "}
        </h1>{" "}
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {" "}
          Configure governance defaults for evidence retention, transcript
          visibility, exports, and scorecard enforcement.{" "}
        </p>{" "}
      </section>{" "}
      <section>
        {" "}
        <CreditsPanel />{" "}
      </section>{" "}
      <Card className="border-border bg-card">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle className="flex items-center gap-2">
            {" "}
            <ShieldCheck className="h-4 w-4 text-primary" /> Governance policy{" "}
            <InfoHint content="Organization-wide defaults that control how interview evidence is retained, who can see transcripts, and whether exports and scorecards are enforced. Org-admins can change these." />{" "}
          </CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="grid gap-4 md:grid-cols-2">
          {" "}
          <PolicyItem
            label="Evidence retention"
            value={
              settings ? `${settings.retentionDays} days` : "Default: 365 days"
            }
            hint="How long interview recordings, transcripts, and evidence are kept before automatic deletion."
          />{" "}
          <PolicyItem
            label="Transcript visibility"
            value={settings?.transcriptVisibility ?? "RECRUITERS"}
            hint="Who in your organization can read full interview transcripts — for example all recruiters, or admins only."
          />{" "}
          <PolicyItem
            label="CSV export"
            value={settings?.exportEnabled === false ? "Disabled" : "Enabled"}
            hint="When enabled, recruiters can download candidate and analytics data as CSV files. Disable to keep data inside the platform."
          />{" "}
          <PolicyItem
            label="Scorecard required"
            value={settings?.requireScorecard ? "Required" : "Optional"}
            hint="When required, reviewers must complete a structured scorecard before advancing or rejecting a candidate."
          />{" "}
          <PolicyItem
            label="Seat limit"
            value={
              settings
                ? `${settings.seatsUsed} of ${settings.seatLimit ?? "unlimited"}`
                : "Unlimited"
            }
            hint="Seats used versus your plan's allowance. This is a soft limit — you'll be warned, but invites are not blocked."
          />{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="border-border bg-card">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle>ATS integrations</CardTitle>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Store provider API credentials (encrypted at rest) and test the
            connection. Push individual candidates to a connected ATS from their
            scorecard page. Org-admins only.{" "}
          </p>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          <AtsIntegrationPanel initial={integrations} />{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="border-border bg-card">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle>Calendar connections</CardTitle>{" "}
          <p className="text-sm text-muted-foreground">
            {" "}
            Connect Google or Outlook so scheduled interviews are mirrored to
            your calendar. Email ICS invites remain enabled even when calendar
            sync is disconnected.{" "}
          </p>{" "}
        </CardHeader>{" "}
        <CardContent>
          {" "}
          <CalendarConnectionsPanel initial={calendars} />{" "}
        </CardContent>{" "}
      </Card>{" "}
      <Card className="border-border bg-card">
        {" "}
        <CardHeader>
          {" "}
          <CardTitle>Administration</CardTitle>{" "}
        </CardHeader>{" "}
        <CardContent className="flex flex-wrap gap-2">
          {" "}
          <Button variant="outline" asChild>
            <Link href="/recruiter/team">Manage team</Link>
          </Button>{" "}
          <Button variant="outline" asChild>
            <Link href="/recruiter/audit">View audit log</Link>
          </Button>{" "}
        </CardContent>{" "}
      </Card>{" "}
    </div>
  );
}
function PolicyItem({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
}) {
  return (
    <div className="rounded-sm border border-border bg-background/40 p-4">
      {" "}
      <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {" "}
        {label}{" "}
        {hint ? (
          <InfoHint content={hint} label={`About ${label}`} />
        ) : null}{" "}
      </p>{" "}
      <p className="mt-2 text-lg font-semibold text-foreground">{value}</p>{" "}
    </div>
  );
}
