import Link from "next/link";
import { Building2, CreditCard, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab = "gym" } = await searchParams;

  let gymName = "GYMFOX Studio";
  let currency = "INR";
  let role = "gym_owner";

  if (isSupabaseConfigured()) {
    const ctx = await getAuthContext();
    const active = ctx?.memberships[0];
    if (active) {
      gymName = active.gymName;
      currency = active.currency;
      role = active.role;
    }
  }

  const tabs = [
    { key: "gym", label: "Gym settings", icon: Building2 },
    { key: "staff", label: "Staff permissions", icon: ShieldCheck },
    { key: "subscription", label: "Subscription", icon: CreditCard },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          Workspace Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your gym profile, role-based access, and GYMFOX plan
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <Link key={item.key} href={`/settings?tab=${item.key}`}>
              <Button
                variant={active ? "default" : "outline"}
                size="sm"
                className="gap-1.5"
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Button>
            </Link>
          );
        })}
      </div>

      {tab === "staff" ? (
        <Card>
          <CardHeader>
            <CardTitle>Role-Based Access Control (RBAC)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Your active role is{" "}
              <Badge variant="default" className="capitalize">
                {role.replace("_", " ")}
              </Badge>
              . Access is enforced on both Server Actions and PostgreSQL RLS.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-muted p-4">
                <p className="font-semibold">Gym Owner &amp; Branch Manager</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Full access to members, billing, trainers, reports, and branch settings.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-muted p-4">
                <p className="font-semibold">Front Desk Staff &amp; Trainers</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scoped to assigned branch check-ins, member enrollment, and fitness plans.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : tab === "subscription" ? (
        <Card>
          <CardHeader>
            <CardTitle>GYMFOX SaaS Subscription</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold">Starter / Trial Plan</p>
              <p className="text-xs text-muted-foreground">
                Multi-tenant RLS active • Powered by MERU Technologies
              </p>
            </div>
            <Link href="/branches">
              <Button variant="outline" size="sm">
                Manage Branches
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Gym Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Gym Name</span>
              <span className="font-semibold">{gymName}</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <span className="text-muted-foreground">Billing Currency</span>
              <span className="font-semibold">{currency}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Onboarding</span>
              <Badge variant="success">Completed</Badge>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
