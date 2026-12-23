import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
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
    <div className="relative min-h-svh bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="relative hidden min-h-full isolate overflow-hidden bg-secondary p-10 text-white lg:flex lg:flex-col">
        <Image src="/images/premium-splash.webp" alt="" fill loading="eager" className="object-cover object-[50%_40%]" sizes="(min-width: 1024px) 50vw, 1px" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/90" />
        <Link href="/welcome" className="relative w-fit" aria-label="GYMFOX welcome"><GymFoxLogo variant="dark" hideSubtitle /></Link>
        <p className="relative mt-auto max-w-sm pt-20 text-3xl leading-tight font-bold tracking-tight">Power Your Fitness Business</p>
      </aside>
      <div className="relative flex min-h-svh flex-col items-center justify-center px-4 pt-20 pb-10">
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
    </div>
  );
}
