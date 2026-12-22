"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  Building2,
  Compass,
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  QrCode,
  Target,
  Users,
  X,
} from "lucide-react";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { Badge } from "@/components/ui/badge";
import { DASHBOARD_NAV_ITEMS, type NavItem } from "@/config/navigation";
import { signOutAction } from "@/modules/auth/actions";

const ICON_MAP: Record<NavItem["iconKey"], typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  members: Users,
  plans: CreditCard,
  attendance: QrCode,
  trainers: Dumbbell,
  workouts: Dumbbell,
  payments: CreditCard,
  crm: Target,
  whatsapp: MessageSquare,
  inventory: Package,
  reports: BarChart3,
  branches: Building2,
  assistant: Bot,
  explore: Compass,
};

interface DashboardShellProps {
  gymName: string;
  userName: string;
  isDemoMode: boolean;
  children: ReactNode;
}

export function DashboardShell({
  gymName,
  userName,
  isDemoMode,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Dashboard Navigation" className="space-y-1">
      {DASHBOARD_NAV_ITEMS.map((item) => {
        const Icon = ICON_MAP[item.iconKey];
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href) && item.enabled;

        if (!item.enabled) {
          return (
            <div
              key={item.label}
              title="Coming in upcoming phases"
              className="flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-400/75"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </span>
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                Soon
              </span>
            </div>
          );
        }

        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={onNavigate}
            className={
              isActive
                ? "flex items-center gap-3 rounded-lg bg-primary px-3.5 py-2.5 text-sm font-medium text-white shadow-xs"
                : "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-secondary-elevated hover:text-white"
            }
          >
            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Dark Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between bg-secondary p-5 text-secondary-foreground lg:flex">
        <div>
          <div className="mb-6 px-1">
            <GymFoxLogo variant="dark" />
          </div>
          <div className="mb-5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5">
            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Active Gym
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-white">
              {gymName}
            </p>
          </div>
          {renderNavLinks()}
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4">
          {!isDemoMode ? (
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </form>
          ) : null}
          <MeruBadge />
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col justify-between bg-secondary p-5 text-white">
            <div>
              <div className="mb-6 flex items-center justify-between">
                <GymFoxLogo variant="dark" />
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {renderNavLinks(() => setMobileOpen(false))}
            </div>
            <div className="border-t border-white/10 pt-4">
              <MeruBadge />
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-slate-700 hover:bg-surface-muted lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <GymFoxLogo variant="light" compact />
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-muted-foreground">
                {gymName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isDemoMode ? (
              <Badge variant="warning">Preview Mode (Local)</Badge>
            ) : null}
            <button
              type="button"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-slate-600 hover:bg-surface-muted"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-600" />
            </button>
            <div className="flex h-9 items-center gap-2 rounded-full border border-border bg-surface-muted px-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                {userName.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden text-xs font-semibold sm:inline">
                {userName}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-surface px-2 lg:hidden"
      >
        {DASHBOARD_NAV_ITEMS.slice(0, 3).map((item) => {
          const Icon = ICON_MAP[item.iconKey];
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.label}
              href={item.href}
              className={
                isActive
                  ? "flex flex-col items-center gap-1 text-primary"
                  : "flex flex-col items-center gap-1 text-slate-500"
              }
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} />
              <span className="text-[11px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
