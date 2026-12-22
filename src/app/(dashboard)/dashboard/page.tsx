import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  QrCode,
  Target,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { DashboardFilters } from "@/modules/dashboard/components/dashboard-filters";
import { MobileSuperDashboard } from "@/modules/dashboard/components/mobile-super-dashboard";
import {
  getOwnerDashboardData,
  type DashboardDateRange,
} from "@/modules/dashboard/queries";

export default async function OwnerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; branch?: string }>;
}) {
  const params = await searchParams;
  const activeRange: DashboardDateRange =
    params.range === "7d" || params.range === "30d" ? params.range : "month";
  const activeBranch = params.branch ?? "all";

  const data = await getOwnerDashboardData(activeRange, activeBranch);

  const kpis = [
    {
      label: "Revenue this month",
      value: formatCurrency(data.metrics.revenueThisMonth, data.currency),
      sub: activeRange === "month" ? "Current calendar month" : `Last ${activeRange}`,
      icon: Wallet,
      tone: "bg-primary-tint text-primary",
      href: "/payments",
    },
    {
      label: "Active members",
      value: String(data.metrics.activeMembers),
      sub: "Active & expiring",
      icon: Users,
      tone: "bg-emerald-50 text-emerald-700",
      href: "/members",
    },
    {
      label: "Expiring memberships",
      value: String(data.metrics.expiringMemberships),
      sub: "Within next 7 days",
      icon: CalendarClock,
      tone: "bg-amber-50 text-amber-700",
      href: "/members",
    },
    {
      label: "Pending payments",
      value: formatCurrency(data.metrics.pendingPaymentsAmount, data.currency),
      sub: `${data.metrics.pendingPaymentsCount} open invoices`,
      icon: CreditCard,
      tone: "bg-red-50 text-red-700",
      href: "/payments",
    },
    {
      label: "Today's attendance",
      value: String(data.metrics.todaysAttendance),
      sub: "Check-ins today",
      icon: QrCode,
      tone: "bg-blue-50 text-blue-700",
      href: "/attendance",
    },
    {
      label: "New enquiries",
      value: String(data.metrics.newEnquiries),
      sub: "Open CRM pipeline",
      icon: Target,
      tone: "bg-purple-50 text-purple-700",
      href: "/crm",
    },
  ] as const;

  const quickActions = [
    { label: "Add member", href: "/members", icon: UserPlus, variant: "default" as const },
    { label: "Collect payment", href: "/payments", icon: CreditCard, variant: "outline" as const },
    { label: "Record attendance", href: "/attendance", icon: QrCode, variant: "outline" as const },
    { label: "Create enquiry", href: "/crm", icon: Target, variant: "outline" as const },
  ];

  const attentionCounters = [
    {
      label: "Expiring today",
      count: data.attention.expiringTodayCount,
      href: "/members",
    },
    {
      label: "Upcoming renewals",
      count: data.attention.upcomingRenewalsCount,
      href: "/members",
    },
    {
      label: "Overdue payments",
      count: data.attention.overduePaymentsCount,
      href: "/payments",
    },
    {
      label: "Pending enquiries",
      count: data.attention.pendingEnquiriesCount,
      href: "/crm",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Mobile Paytm-Inspired Super App View (< lg) */}
      <MobileSuperDashboard data={data} />

      {/* Desktop Header, Filters, Quick Actions & 6 KPIs (>= lg) */}
      <div className="hidden space-y-6 lg:block">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Good morning, {data.userName}
            </h1>
            <p className="text-sm text-muted-foreground">
              Daily operations overview for {data.gymName}
            </p>
          </div>

          <DashboardFilters
            branches={data.branches}
            activeRange={activeRange}
            activeBranch={activeBranch}
          />
        </div>

        {/* Quick Actions */}
        <section aria-label="Quick Actions" className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link key={act.label} href={act.href}>
                <Button variant={act.variant} className="w-full sm:w-auto">
                  <Icon className="h-4 w-4" />
                  {act.label}
                </Button>
              </Link>
            );
          })}
        </section>

        {/* 6 Operational KPIs */}
        <section
          aria-label="Key Business Metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Link
                key={kpi.label}
                href={kpi.href}
                className="group rounded-xl border border-border bg-surface p-5 shadow-xs transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">
                      {kpi.label}
                    </p>
                    <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-foreground">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
                  </div>
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${kpi.tone}`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      </div>

      {/* Actionable Attention Section */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-primary" />
            <CardTitle>Needs Attention</CardTitle>
          </div>
          <div className="flex flex-wrap gap-2">
            {attentionCounters.map((item) => (
              <Link key={item.label} href={item.href}>
                <Badge
                  variant={item.count > 0 ? "warning" : "neutral"}
                  className="gap-1.5 px-2.5 py-1"
                >
                  <span>{item.label}:</span>
                  <strong className="tabular-nums">{item.count}</strong>
                </Badge>
              </Link>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {data.attention.items.length === 0 ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-border bg-surface-muted p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  No urgent items right now
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {data.isLive
                    ? "Expiring memberships, overdue invoices, and open enquiries will appear here automatically."
                    : "Connect Supabase or add members, invoices, and enquiries to see live alerts."}
                </p>
              </div>
              <Link href="/members">
                <Button size="sm" variant="outline" className="gap-1.5">
                  Add first member
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.attention.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {item.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.subtitle}
                    </p>
                  </div>
                  <Link href={item.href}>
                    <Button size="sm" variant="outline">
                      {item.actionLabel}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Members</CardTitle>
            <Link
              href="/members"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentMembers.length === 0 ? (
              <EmptyState
                title="No members enrolled yet"
                description="Enroll your first gym member to track plans, attendance, and renewals."
              />
            ) : (
              <div className="divide-y divide-border">
                {data.recentMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-subtle text-xs font-bold text-foreground">
                        {member.fullName.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {member.fullName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Joined {member.joinedLabel}
                        </p>
                      </div>
                    </div>
                    <Badge variant="success" className="capitalize">
                      {member.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Payments</CardTitle>
            <Link
              href="/payments"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View ledger
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentPayments.length === 0 ? (
              <EmptyState
                title="No payments recorded in this period"
                description="Recorded cash, UPI, card, or webhook-verified payments will appear here."
              />
            ) : (
              <div className="divide-y divide-border">
                {data.recentPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold tabular-nums text-foreground">
                          {formatCurrency(payment.amount, data.currency)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {payment.label}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {payment.timeLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
