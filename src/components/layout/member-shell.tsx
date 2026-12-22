"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Dumbbell, Home, TrendingUp, User } from "lucide-react";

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

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background text-foreground shadow-sm">
      {/* Member Top Header */}
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface px-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-bold text-white">
            {memberName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <p className="text-sm font-bold leading-tight">
              Hi, {memberName}
            </p>
            <p className="text-xs text-muted-foreground">Member</p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Member notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-muted text-slate-700"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 pb-24">{children}</main>

      {/* Sticky Bottom Navigation */}
      <nav
        aria-label="Member App Navigation"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto flex h-16 max-w-md items-center justify-around border-t border-border bg-surface px-2"
      >
        {MEMBER_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={
                active
                  ? "flex flex-col items-center gap-1 text-primary"
                  : "flex flex-col items-center gap-1 text-slate-400 hover:text-slate-600"
              }
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
              <span className="text-[11px] font-semibold">{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
