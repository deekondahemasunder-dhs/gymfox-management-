import type { ReactNode } from "react";
import Link from "next/link";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** Light/dark-aware centered auth card with subtle Fox Orange top accent. */
export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <div className="h-1.5 w-full bg-primary" />
        <div className="p-6 sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <Link href="/welcome" aria-label="GYMFOX Welcome">
              <GymFoxLogo variant="light" />
            </Link>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
              {title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>

      <div className="mt-6">
        <MeruBadge className="text-muted-foreground [&>span:first-child]:bg-secondary [&>span:first-child]:text-white" />
      </div>
    </div>
  );
}
