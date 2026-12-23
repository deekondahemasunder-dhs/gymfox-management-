"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarCheck, Dumbbell, Home, QrCode, User } from "lucide-react";
import { GymFoxLogo } from "@/components/brand/gymfox-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

const tabs = [
  { label: "Home", href: "/app/home", icon: Home },
  { label: "Workouts", href: "/app/workouts", icon: Dumbbell },
  { label: "Scan", href: "/check-in", icon: QrCode },
  { label: "Attendance", href: "/check-in/history", icon: CalendarCheck },
  { label: "Profile", href: "/app/profile", icon: User },
] as const;

export function MemberShell({ memberName, children }: { memberName: string; children: ReactNode }) {
  const pathname = usePathname();
  return <div className="gf-mobile-content mx-auto flex min-h-svh max-w-xl flex-col border-x border-border bg-background text-foreground lg:pb-24">
    <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-2 border-b border-border bg-surface px-3">
      <Link href="/app/home" aria-label="Member home"><GymFoxLogo variant="light" hideSubtitle /></Link>
      <div className="flex min-w-0 items-center gap-1.5">
        <ThemeToggle />
        <Link href="/app/notifications" aria-label="Notifications" className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-surface">
          <Bell size={18} />
        </Link>
        <Link href="/app/profile" aria-label={`${memberName} profile`} className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-white">
          {memberName.slice(0, 1).toUpperCase()}
        </Link>
      </div>
    </header>
    <main className="min-w-0 flex-1 p-4">{children}</main>
    <nav aria-label="Member app navigation" className="gf-mobile-nav fixed inset-x-0 bottom-0 z-30 mx-auto max-w-xl border-t border-border bg-surface/95 backdrop-blur">
      <div className="grid h-16 grid-cols-5 items-center px-1">
        {tabs.map(({ label, href, icon: Icon }) => <Link href={href} key={href} aria-current={pathname === href ? "page" : undefined}
          className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${pathname === href ? "text-[var(--accent-text)]" : "text-muted-foreground"}`}>
          <span className={label === "Scan" ? "gf-nav-qr" : "grid size-7 place-items-center"}><Icon size={label === "Scan" ? 24 : 18} /></span>
          <span>{label}</span>
        </Link>)}
      </div>
    </nav>
  </div>;
}
