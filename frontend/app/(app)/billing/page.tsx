import { Card, CardContent } from "@/components/ui/card";
import { CreditCard } from "lucide-react";

export default function BillingPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Billing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your subscription and interview credits.
        </p>
      </div>
      <Card className="bg-card border-border">
        <CardContent className="pt-8 pb-8 flex flex-col items-center gap-3 text-center">
          <CreditCard className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">Billing coming soon</p>
          <p className="text-xs text-muted-foreground max-w-sm">
            You&apos;re currently on the free plan with 5 interview credits. Subscription management will be available here soon.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
