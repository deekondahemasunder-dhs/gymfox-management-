"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Dumbbell, Home, TrendingUp, User, X } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

const MEMBER_TABS = [
  { label: "Home", href: "/app/home", icon: Home },
  { label: "Workouts", href: "/app/workouts", icon: Dumbbell },
  { label: "Progress", href: "/app/progress", icon: TrendingUp },
  { label: "Profile", href: "/app/profile", icon: User },
] as const;

export function MemberShell({
  memberName,
  children,
}: {
  memberName: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [showAlerts, setShowAlerts] = useState(false);

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background text-foreground shadow-sm">
      {/* Member Top Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface px-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-bold text-white">
            {memberName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="text-sm font-bold leading-tight">
              Hi, {memberName}
            </p>
            <p className="text-[11px] text-muted-foreground">Member</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <button
            type="button"
            aria-label="Member notifications"
            aria-expanded={showAlerts}
            onClick={() => setShowAlerts((prev) => !prev)}
            className="relative flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface-muted text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {showAlerts ? (
              <X className="h-4 w-4" />
            ) : (
              <>
                <Bell className="h-4 w-4" />
                <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-primary" />
              </>
            )}
          </button>
        </div>
      </header>

      {showAlerts ? (
        <div className="border-b border-border bg-surface px-4 py-3 text-xs">
          <p className="font-semibold text-foreground">Reminders</p>
          <ul className="mt-1.5 space-y-1 text-muted-foreground">
            <li>• Chest &amp; Triceps session scheduled today with Coach Arjun</li>
            <li>• Quarterly Pro membership active through 15 Mar 2027</li>
          </ul>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 p-4 pb-24">{children}</main>

      {/* Sticky Bottom Navigation */}
      <nav
        aria-label="Member App Navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto flex h-16 max-w-md items-center justify-around border-t border-border bg-surface/95 px-2 backdrop-blur"
      >
        {MEMBER_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className="flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span
                className={
                  active
                    ? "flex h-7 w-11 items-center justify-center rounded-full bg-primary/12 text-primary"
                    : "flex h-7 w-11 items-center justify-center rounded-full text-slate-400 hover:text-foreground"
                }
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2.2 : 1.75} />
              </span>
              <span
                className={
                  active
                    ? "text-[11px] font-semibold text-primary"
                    : "text-[11px] font-medium text-muted-foreground"
                }
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
