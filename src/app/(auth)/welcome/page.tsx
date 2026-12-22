import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck, Smartphone } from "lucide-react";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/config/brand";

const HIGHLIGHTS = [
  { icon: Smartphone, text: "Mobile-first PWA for owners, trainers & members" },
  { icon: CheckCircle2, text: "QR check-ins, plans, invoices & WhatsApp automation" },
  { icon: ShieldCheck, text: "Multi-branch isolation with PostgreSQL RLS" },
] as const;

export default function WelcomePage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-secondary px-5 py-8 text-white sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <GymFoxLogo variant="dark" />
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Sign In
        </Link>
      </header>

      <main className="mx-auto my-auto flex w-full max-w-lg flex-col items-center py-12 text-center">
        <span className="inline-flex items-center rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-orange-300">
          {BRAND.subName}
        </span>

        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
          {BRAND.tagline}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
          {BRAND.description}
        </p>

        <div className="mt-8 w-full space-y-3 rounded-2xl border border-white/10 bg-secondary-elevated/80 p-5 text-left">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.text} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.text}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex w-full flex-col gap-3">
          <Link href="/signup" className="w-full">
            <Button size="lg" className="w-full gap-2">
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/login" className="w-full">
            <Button
              size="lg"
              variant="outline"
              className="w-full border-white/25 bg-white/5 text-white hover:bg-white/10"
            >
              Login
            </Button>
          </Link>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-col items-center gap-1 text-center text-xs text-slate-400">
        <MeruBadge />
        <p>A product by {BRAND.parentCompany}</p>
      </footer>
    </div>
  );
}
