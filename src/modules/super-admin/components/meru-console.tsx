"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CreditCard,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { toggleTenantStatusAction } from "@/modules/super-admin/actions";
import type {
  TenantOverviewRecord,
  TenantStatus,
} from "@/modules/super-admin/schemas";

const STATUS_BADGE: Record<TenantStatus, "success" | "warning" | "danger"> = {
  active: "success",
  trial: "warning",
  suspended: "danger",
};

export function MeruConsole({
  initialTenants,
  isDemoMode,
}: {
  initialTenants: TenantOverviewRecord[];
  isDemoMode: boolean;
}) {
  const [tenants, setTenants] = useState<TenantOverviewRecord[]>(initialTenants);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const stats = useMemo(() => {
    const active = tenants.filter((t) => t.status === "active").length;
    const trials = tenants.filter((t) => t.status === "trial").length;
    const mrr = tenants
      .filter((t) => t.status !== "suspended")
      .reduce((sum, t) => sum + (t.mrr ?? 0), 0);
    return { total: tenants.length, active, trials, mrr };
  }, [tenants]);

  const onToggleStatus = (tenant: TenantOverviewRecord) => {
    const nextStatus: TenantStatus =
      tenant.status === "suspended" ? "active" : "suspended";
    setStatusError(null);
    startTransition(async () => {
      const res = await toggleTenantStatusAction(tenant.id, nextStatus);
      if (res.ok) {
        setTenants((prev) =>
          prev.map((t) =>
            t.id === tenant.id ? { ...t, status: nextStatus } : t,
          ),
        );
      } else {
        setStatusError(res.message ?? "Could not update the gym status.");
      }
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Dark MERU Platform Header */}
      <header className="border-b border-white/10 bg-secondary px-4 py-4 text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <GymFoxLogo variant="dark" />
            <Badge variant="default" className="hidden sm:inline-flex">
              MERU Super Admin
            </Badge>
          </div>
          <div className="flex items-center gap-2.5">
            {isDemoMode ? <Badge variant="warning">Preview Mode</Badge> : null}
            <Link href="/dashboard">
              <Button
                size="sm"
                variant="outline"
                className="border-white/20 bg-transparent text-white hover:bg-white/10"
              >
                Owner View
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Platform Control Plane
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage gym tenants, SaaS subscription tiers, and platform health
            </p>
          </div>
          <MeruBadge className="text-slate-500 [&>span:first-child]:bg-secondary [&>span:first-child]:text-white" />
        </div>

        {/* Platform KPIs */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Total Gyms
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums">
                  {stats.total}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-tint text-primary">
                <Building2 className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Active Tenants
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                  {stats.active}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Platform MRR
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums">
                  {isDemoMode ? formatCurrency(stats.mrr, "INR") : "Unavailable"}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <CreditCard className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Active Trials
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700">
                  {stats.trials}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Activity className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </section>

        {statusError ? <p role="alert" className="text-sm text-red-600">{statusError}</p> : null}
        {/* Tenant Directory */}
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Registered Gym Tenants</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Gym</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">Branches / Members</th>
                  <th className="px-4 py-3">MRR</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tenants.map((t) => (
                  <tr key={t.id} className="hover:bg-surface-muted/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{t.gymName}</p>
                      <p className="text-xs text-muted-foreground">{t.city}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {t.ownerEmail}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="info" className="uppercase">
                        {t.planTier}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {t.branchesCount} br • {t.membersCount} mem
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {t.mrr === null ? "Unavailable" : formatCurrency(t.mrr, "INR")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[t.status]}>
                        {t.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant={t.status === "suspended" ? "outline" : "ghost"}
                        disabled={isPending}
                        onClick={() => onToggleStatus(t)}
                        className="gap-1 text-xs"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {t.status === "suspended" ? "Activate" : "Suspend"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  );
}
