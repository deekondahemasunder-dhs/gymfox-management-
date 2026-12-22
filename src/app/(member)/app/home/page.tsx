import Link from "next/link";
import {
  Apple,
  CalendarCheck2,
  CalendarClock,
  ChevronRight,
  CreditCard,
  Dumbbell,
  QrCode,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const QUICK_TILES = [
  {
    label: "My Plan",
    href: "/app/profile",
    icon: CreditCard,
    tone: "bg-blue-50 text-blue-600",
  },
  {
    label: "Attendance",
    href: "/app/profile#qr-pass",
    icon: QrCode,
    tone: "bg-primary-tint text-primary",
  },
  {
    label: "Workouts",
    href: "/app/workouts",
    icon: Dumbbell,
    tone: "bg-amber-50 text-amber-600",
  },
  {
    label: "Diet Plan",
    href: "/app/workouts#diet",
    icon: Apple,
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    label: "Progress",
    href: "/app/progress",
    icon: TrendingUp,
    tone: "bg-purple-50 text-purple-600",
  },
  {
    label: "Bookings",
    href: "/app/profile#bookings",
    icon: CalendarClock,
    tone: "bg-sky-50 text-sky-600",
  },
] as const;

export default function MemberHomePage() {
  return (
    <div className="space-y-5">
      {/* Featured Today's Workout Card */}
      <section className="overflow-hidden rounded-2xl bg-secondary p-5 text-white shadow-sm">
        <p className="text-xs font-medium text-slate-300">
          Today&apos;s Workout
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight">
          Chest &amp; Triceps
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          6 exercises • ~50 mins • Hypertrophy
        </p>
        <div className="mt-4">
          <Link href="/app/workouts">
            <Button size="sm" className="gap-1.5 rounded-full px-4">
              Start Workout
              <ChevronRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* 2x3 Quick-Action Grid */}
      <section
        aria-label="Quick Actions"
        className="grid grid-cols-2 gap-3.5"
      >
        {QUICK_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.label}
              href={tile.href}
              className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-border bg-surface p-5 text-center shadow-xs transition-colors hover:border-primary/40"
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-xl ${tile.tone}`}
              >
                <Icon className="h-6 w-6" strokeWidth={1.75} />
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
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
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
          className="text-xs font-semibold text-primary hover:underline"
        >
          Show QR
        </Link>
      </section>
    </div>
  );
}
