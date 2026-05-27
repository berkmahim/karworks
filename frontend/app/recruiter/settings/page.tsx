import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { OrgRequired } from "@/components/recruiter/org-required";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchAtsIntegrations, fetchRecruiterOrgSettings } from "@/lib/api";

export default async function RecruiterSettingsPage() {
  const { getToken, orgId } = await auth();
  if (!orgId) return <OrgRequired />;

  const token = await getToken();
  const [settings, integrations] = token
    ? await Promise.all([
        fetchRecruiterOrgSettings(token),
        fetchAtsIntegrations(token),
      ])
    : [null, []];

  return (
    <div className="space-y-7">
      <section className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.26em] text-primary">
          Enterprise controls
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground">
          Recruiter settings
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Configure governance defaults for evidence retention, transcript
          visibility, exports, and scorecard enforcement.
        </p>
      </section>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Governance policy
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <PolicyItem
            label="Evidence retention"
            value={
              settings ? `${settings.retentionDays} days` : "Default: 365 days"
            }
          />
          <PolicyItem
            label="Transcript visibility"
            value={settings?.transcriptVisibility ?? "RECRUITERS"}
          />
          <PolicyItem
            label="CSV export"
            value={settings?.exportEnabled === false ? "Disabled" : "Enabled"}
          />
          <PolicyItem
            label="Scorecard required"
            value={settings?.requireScorecard ? "Required" : "Optional"}
          />
          <PolicyItem
            label="Seat limit"
            value={
              settings
                ? `${settings.seatsUsed} of ${settings.seatLimit ?? "unlimited"}`
                : "Unlimited"
            }
          />
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>ATS integrations</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {(["GREENHOUSE", "LEVER", "ASHBY", "WORKABLE"] as const).map(
            (provider) => {
              const integration = integrations.find(
                (item) => item.provider === provider,
              );
              return (
                <PolicyItem
                  key={provider}
                  label={provider}
                  value={integration?.status ?? "DISCONNECTED"}
                />
              );
            },
          )}
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>Administration</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/recruiter/team">Manage team</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/recruiter/audit">View audit log</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function PolicyItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-background/40 p-4">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 text-lg font-semibold text-foreground">{value}</p>
    </div>
  );
}
