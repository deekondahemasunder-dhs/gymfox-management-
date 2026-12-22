import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Plus,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import { MembershipTrendChart } from "@/modules/dashboard/components/membership-trend-chart";
import { PlanOverviewChart } from "@/modules/dashboard/components/plan-overview-chart";

const TREND_DATA = [
  { month: "Jul", members: 352 },
  { month: "Aug", members: 384 },
  { month: "Sep", members: 412 },
  { month: "Oct", members: 446 },
  { month: "Nov", members: 471 },
  { month: "Dec", members: 487 },
];

const PLAN_SLICES = [
  { name: "Monthly", percent: 56, color: "#FF6A00" },
  { name: "Quarterly", percent: 24, color: "#3B82F6" },
  { name: "Half Yearly", percent: 12, color: "#16A34A" },
  { name: "Yearly", percent: 8, color: "#8B5CF6" },
];

const RECENT_MEMBERS = [
  { name: "Priya N", joined: "Joined today", status: "Active" },
  { name: "Rahul Kumar", joined: "Joined today", status: "Active" },
  { name: "Anil Reddy", joined: "Joined yesterday", status: "Active" },
] as const;

const RECENT_PAYMENTS = [
  { amount: 4500, label: "Membership Renewal", time: "2 min ago" },
  { amount: 12000, label: "New Membership", time: "15 min ago" },
  { amount: 3000, label: "Plan Upgrade", time: "28 min ago" },
] as const;

export default function OwnerDashboardPage() {
  const kpis = [
    {
      label: "Total Members",
      value: "487",
      delta: "+5.2%",
      icon: Users,
      iconBg: "bg-primary-tint text-primary",
    },
    {
      label: "New Members",
      value: "32",
      delta: "+14.3%",
      icon: UserPlus,
      iconBg: "bg-blue-50 text-blue-600",
    },
    {
      label: "This Month Revenue",
      value: formatCurrency(276500, "INR"),
      delta: "+8.9%",
      icon: CreditCard,
      iconBg: "bg-amber-50 text-amber-600",
    },
    {
      label: "Attendance Rate",
      value: "96%",
      delta: "+3.1%",
      icon: Activity,
      iconBg: "bg-emerald-50 text-emerald-600",
    },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Good Morning, Admin
          </h1>
          <p className="text-sm text-muted-foreground">
            Here&apos;s your gym overview
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/app/home">
            <Button variant="ghost" size="sm">
              Member PWA
            </Button>
          </Link>
          <Link href="/plans">
            <Button variant="outline" size="sm">
              Manage Plans
            </Button>
          </Link>
          <Link href="/members">
            <Button size="sm" className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add Member
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {kpi.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {kpi.delta}
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${kpi.iconBg}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <MembershipTrendChart data={TREND_DATA} />
        <PlanOverviewChart totalMembers={487} slices={PLAN_SLICES} />
      </section>

      {/* Recent Lists Row */}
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
          <CardContent className="divide-y divide-border">
            {RECENT_MEMBERS.map((member) => (
              <div
                key={member.name}
                className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                    {member.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {member.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {member.joined}
                    </p>
                  </div>
                </div>
                <Badge variant="success">{member.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Payments</CardTitle>
            <span className="text-xs text-muted-foreground">Verified</span>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {RECENT_PAYMENTS.map((payment) => (
              <div
                key={`${payment.label}-${payment.time}`}
                className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(payment.amount, "INR")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {payment.label}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">
                  {payment.time}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
