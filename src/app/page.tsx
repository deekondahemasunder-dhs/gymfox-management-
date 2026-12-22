import Link from "next/link";
import {
  Activity,
  BarChart3,
  Bell,
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  Package,
  QrCode,
  Settings,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BRAND } from "@/config/brand";
import { formatCurrency } from "@/lib/utils";
import { MobileSuperDashboard } from "@/modules/dashboard/components/mobile-super-dashboard";
import type { OwnerDashboardData } from "@/modules/dashboard/queries";

const PREVIEW_MOBILE_DATA: OwnerDashboardData = {
  isLive: false,
  gymName: "IronPeak Fitness",
  userName: "Admin",
  currency: "INR",
  branches: [{ id: "all", name: "Indiranagar Main" }],
  metrics: {
    revenueThisMonth: 276500,
    activeMembers: 487,
    expiringMemberships: 19,
    pendingPaymentsCount: 6,
    pendingPaymentsAmount: 18500,
    todaysAttendance: 142,
    newEnquiries: 11,
  },
  attention: {
    expiringTodayCount: 3,
    upcomingRenewalsCount: 16,
    overduePaymentsCount: 4,
    pendingEnquiriesCount: 7,
    items: [],
  },
  recentMembers: [],
  recentPayments: [],
};

const NAV_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Members", icon: Users, active: false },
  { label: "Memberships", icon: CreditCard, active: false },
  { label: "Attendance", icon: QrCode, active: false },
  { label: "Trainers", icon: Dumbbell, active: false },
  { label: "Inventory", icon: Package, active: false },
  { label: "Reports", icon: BarChart3, active: false },
  { label: "Settings", icon: Settings, active: false },
] as const;

const KPI_CARDS = [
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

export default function HomePage() {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Dark Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-secondary p-5 text-secondary-foreground lg:flex">
        <div>
          <div className="mb-8 px-1">
            <GymFoxLogo variant="dark" />
          </div>
          <nav aria-label="Primary Navigation" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={
                    item.active
                      ? "flex min-h-11 items-center gap-3 rounded-lg bg-primary px-3.5 py-2.5 text-sm font-semibold text-primary-foreground shadow-xs"
                      : "flex min-h-11 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-secondary-elevated hover:text-white"
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 pt-4">
          <MeruBadge />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface px-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="lg:hidden">
              <GymFoxLogo variant="light" hideSubtitle />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-lg font-bold tracking-tight sm:text-xl">
                {BRAND.name} Foundation
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/dashboard">
              <Button size="sm" variant="outline" className="hidden sm:inline-flex">
                Dashboard
              </Button>
            </Link>
            <Link href="/welcome">
              <Button size="sm" variant="ghost" className="hidden sm:inline-flex">
                Welcome
              </Button>
            </Link>
            <Link href="/onboarding">
              <Button size="sm" variant="outline" className="hidden sm:inline-flex">
                Onboarding
              </Button>
            </Link>
            <Link href="/login">
              <Button size="sm">Login</Button>
            </Link>
            <button
              type="button"
              aria-label="Notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-slate-600 hover:bg-surface-muted"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-600" />
            </button>
          </div>
        </header>

        {/* Preview Canvas */}
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-3 sm:p-6">
          <MobileSuperDashboard data={PREVIEW_MOBILE_DATA} />

          <section className="hidden grid-cols-1 gap-4 sm:grid-cols-2 lg:grid xl:grid-cols-4">
            {KPI_CARDS.map((kpi) => {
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

          <section className="hidden grid-cols-1 gap-6 lg:grid lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Architecture & Design System Ready</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Phase 1 establishes the centralized brand tokens, Inter
                  typography, PWA manifest, reusable UI primitives, and core
                  multi-tenant PostgreSQL Row Level Security schema.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge variant="success">RLS Enforced</Badge>
                  <Badge variant="info">TypeScript Strict</Badge>
                  <Badge variant="neutral">Modular Monolith</Badge>
                  <Badge variant="warning">Awaiting Phase 2 Auth</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2.5">
                <Button className="w-full" size="sm">
                  Add Member
                </Button>
                <Button className="w-full" size="sm" variant="outline">
                  New Plan
                </Button>
                <Button className="w-full" size="sm" variant="outline">
                  Record Fee
                </Button>
                <Button className="w-full" size="sm" variant="secondary">
                  Scan QR
                </Button>
              </CardContent>
            </Card>
          </section>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-surface px-2 lg:hidden"
      >
        {NAV_ITEMS.slice(0, 4).map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={
                item.active
                  ? "flex flex-col items-center gap-0.5 text-primary"
                  : "flex flex-col items-center gap-0.5 text-slate-500"
              }
            >
              <span
                className={
                  item.active
                    ? "flex h-7 w-11 items-center justify-center rounded-full bg-primary-tint text-primary"
                    : "flex h-7 w-11 items-center justify-center rounded-full"
                }
              >
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <span className="text-[11px] font-medium">{item.label}</span>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
