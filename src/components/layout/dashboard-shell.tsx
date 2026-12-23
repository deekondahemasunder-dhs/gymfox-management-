"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  CreditCard,
  Dumbbell,
  CircleHelp,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Package,
  QrCode,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { BrandIntro } from "@/components/brand/brand-intro";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import {
  DASHBOARD_NAV_GROUPS,
  MOBILE_PRIMARY_TABS,
  type NavIconKey,
} from "@/config/navigation";
import type { GymRole } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/modules/auth/actions";

const ICON_MAP: Record<NavIconKey, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  members: Users,
  plans: Sparkles,
  attendance: QrCode,
  payments: CreditCard,
  trainers: Dumbbell,
  enquiries: Target,
  marketing: Compass,
  whatsapp: MessageSquare,
  inventory: Package,
  reports: BarChart3,
  expenses: ReceiptText,
  support: CircleHelp,
  branches: Building2,
  settings: Settings,
  permissions: ShieldCheck,
  subscription: CreditCard,
};

interface DashboardShellProps {
  gymName: string;
  userName: string;
  userRole: GymRole;
  isDemoMode: boolean;
  children: ReactNode;
}

const subscribeSidebar = (cb: () => void) => {
  window.addEventListener("gymfox-sidebar", cb);
  return () => window.removeEventListener("gymfox-sidebar", cb);
};

export function DashboardShell({
  gymName,
  userName,
  userRole,
  isDemoMode,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const openServices = () => setMoreOpen(true);
    window.addEventListener("gymfox-open-services", openServices);
    return () => window.removeEventListener("gymfox-open-services", openServices);
  }, []);

  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    () => window.localStorage.getItem("gymfox-sidebar-collapsed") === "true",
    () => false,
  );

  const toggleCollapsed = () => {
    const next = !collapsed;
    window.localStorage.setItem("gymfox-sidebar-collapsed", String(next));
    window.dispatchEvent(new Event("gymfox-sidebar"));
  };

  const visibleGroups = DASHBOARD_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.allowedRoles.includes(userRole)),
  })).filter((group) => group.items.length > 0);

  const isItemActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href.startsWith("/reports")) return pathname === "/reports" &&
      (href.includes("view=expenses") === (searchParams.get("view") === "expenses"));
    if (href.startsWith("/settings")) {
      const tab = href.split("tab=")[1];
      const currentTab = searchParams.get("tab") ?? "gym";
      return pathname === "/settings" && currentTab === tab;
    }
    return pathname === href.split("#")[0];
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <BrandIntro active={pathname === "/dashboard"} />
      {/* Desktop Dark Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col bg-secondary text-secondary-foreground transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen",
          collapsed ? "w-[76px]" : "w-[204px] xl:w-[220px]",
        )}
      >
        {/* Sidebar Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
          <Link href="/dashboard" aria-label="GYMFOX Overview">
            <GymFoxLogo variant="dark" compact={collapsed} hideSubtitle />
          </Link>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Independently Scrollable Grouped Navigation */}
        <nav
          aria-label="Workspace Navigation"
          className="flex-1 space-y-3 overflow-y-auto px-2.5 py-3"
        >
          {visibleGroups.map((group) => (
            <div key={group.section}>
              {!collapsed ? (
                <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                  {group.section}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = ICON_MAP[item.iconKey];
                  const active = isItemActive(item.href);
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        collapsed && "justify-center px-0",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                          : "text-slate-300 hover:bg-secondary-elevated hover:text-white",
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                      {!collapsed ? (
                        <span className="truncate">{item.label}</span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="shrink-0 space-y-2 border-t border-white/10 p-3">
          {!isDemoMode ? (
            <form action={signOutAction}>
              <button
                type="submit"
                title={collapsed ? "Sign Out" : undefined}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                  collapsed && "justify-center px-0",
                )}
              >
                <LogOut className="h-4 w-4 shrink-0" />
                {!collapsed ? <span>Sign Out</span> : null}
              </button>
            </form>
          ) : null}
          <div className={cn("px-2 py-1", collapsed && "flex justify-center px-0")}>
            <MeruBadge compact={collapsed} />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="gf-mobile-content flex min-w-0 flex-1 flex-col">
        <header className="gf-app-header sticky top-0 z-20 flex items-center justify-between border-b border-border bg-surface px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Open all modules"
              onClick={() => setMoreOpen(true)}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/dashboard" className="inline-flex min-h-11 items-center lg:hidden">
              <GymFoxLogo variant="light" hideSubtitle />
            </Link>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-xs font-semibold text-foreground">
                {gymName}
              </p>
              <p className="text-[11px] capitalize text-muted-foreground">
                {userRole.replace("_", " ")} workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isDemoMode ? (
              <Badge variant="warning" className="hidden sm:inline-flex">
                Sample Preview
              </Badge>
            ) : null}
            <ThemeToggle />
            <Link
              href="/notifications"
              aria-label="Notifications"
              title="Notifications"
              className="flex size-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <div className="flex h-10 items-center gap-2 rounded-full border border-border bg-surface-muted px-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                {userName.slice(0, 1).toUpperCase()}
              </span>
              <span className="hidden text-xs font-semibold sm:inline">
                {userName}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] flex-1 p-3 sm:p-5">
          {children}
        </main>
      </div>

      {/* Mobile 5-Tab Bottom Navigation */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="gf-mobile-nav fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center px-1">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const tab = userRole === "trainer" && item.iconKey === "payments"
              ? { label: "Trainers", href: "/trainers", iconKey: "trainers" as const } : item;
            const Icon = tab.iconKey === "overview" ? Home : ICON_MAP[tab.iconKey];
            const isQr = tab.iconKey === "attendance";
            const active =
              tab.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.label}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "font-semibold text-[var(--accent-text)]" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    isQr ? "gf-nav-qr" : "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                    !isQr && active ? "bg-primary-tint text-[var(--accent-text)]" : "",
                  )}
                >
                  <Icon className={isQr ? "size-6" : "size-5"} strokeWidth={active || isQr ? 2.1 : 1.75} />
                </span>
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Modules Bottom Sheet */}
      <Dialog
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="All GYMFOX Modules"
        description={gymName}
      >
        <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
          {visibleGroups.map((group) => (
            <div key={group.section}>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                {group.section}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {group.items.map((item) => {
                  const Icon = ICON_MAP[item.iconKey];
                  const active = isItemActive(item.href);
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface-muted text-foreground hover:border-primary/40",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          {!isDemoMode ? (
            <form action={signOutAction} className="pt-2">
              <button
                type="submit"
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface-muted text-xs font-semibold text-foreground hover:bg-surface-subtle cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </form>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
