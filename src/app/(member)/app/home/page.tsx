import Link from "next/link";
import {
  Apple,
  CalendarCheck2,
  ChevronRight,
  CreditCard,
  Dumbbell,
  QrCode,
  Receipt,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const QUICK_TILES = [
  {
    label: "My Plan",
    href: "/app/profile",
    icon: CreditCard,
    tone: "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300",
  },
  {
    label: "QR Check-in",
    href: "/app/profile#qr-pass",
    icon: QrCode,
    tone: "bg-primary/12 text-primary",
  },
  {
    label: "Workouts",
    href: "/app/workouts",
    icon: Dumbbell,
    tone: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-300",
  },
  {
    label: "Diet Plan",
    href: "/app/workouts#diet",
    icon: Apple,
    tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  {
    label: "Progress",
    href: "/app/progress",
    icon: TrendingUp,
    tone: "bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-300",
  },
  {
    label: "Payments",
    href: "/app/profile#payments",
    icon: Receipt,
    tone: "bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-300",
  },
] as const;

export default function MemberHomePage() {
  return (
    <div className="space-y-4">
      {/* Featured Today's Workout Card */}
      <section className="relative overflow-hidden rounded-2xl bg-secondary p-5 text-white shadow-sm">
        <img
          src="/images/gym-banner-hero.svg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220] via-[#0B1220]/90 to-[#0B1220]/55" />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-300">
              Today&apos;s Workout
            </p>
            <Link
              href="/app/profile#qr-pass"
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur hover:bg-white/25"
            >
              <QrCode className="h-3.5 w-3.5" />
              QR Pass
            </Link>
          </div>
          <h1 className="mt-1.5 text-xl font-bold tracking-tight">
            Chest &amp; Triceps
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            5 exercises • ~50 mins • Hypertrophy
          </p>
          <div className="mt-4">
            <Link href="/app/workouts">
              <Button size="sm" className="min-h-11 gap-1.5 rounded-full px-5">
                Start Workout
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Membership Validity & Assigned Trainer */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/app/profile"
          className="flex items-center justify-between rounded-2xl border border-border bg-surface p-3.5 transition-colors hover:border-primary/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">Membership</p>
              <p className="text-sm font-bold text-foreground">Quarterly Pro</p>
              <p className="text-[11px] text-muted-foreground">
                Valid until 15 Mar 2027
              </p>
            </div>
          </div>
          <Badge variant="success">Active</Badge>
        </Link>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-surface p-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <UserCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">Assigned Trainer</p>
              <p className="text-sm font-bold text-foreground">Coach Arjun</p>
              <p className="text-[11px] text-muted-foreground">
                Strength &amp; Conditioning
              </p>
            </div>
          </div>
          <Badge variant="neutral">7:00 AM</Badge>
        </div>
      </section>

      {/* 2x3 Quick-Action Grid */}
      <section
        aria-label="Quick Actions"
        className="grid grid-cols-2 gap-3"
      >
        {QUICK_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.label}
              href={tile.href}
              className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-surface p-4 text-center shadow-xs transition-colors hover:border-primary/40"
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${tile.tone}`}
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="text-sm font-semibold text-foreground">
                {tile.label}
              </span>
            </Link>
          );
        })}
      </section>

      {/* Streak Summary */}
      <section className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CalendarCheck2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">5-Day Gym Streak</p>
            <p className="text-xs text-muted-foreground">
              18 check-ins this month
            </p>
          </div>
        </div>
        <Link
          href="/app/profile#qr-pass"
          className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-primary hover:underline"
        >
          Show QR
        </Link>
      </section>
    </div>
  );
}
