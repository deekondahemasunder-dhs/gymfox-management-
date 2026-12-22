import Link from "next/link";
import { GymFoxLogo, MeruBadge } from "@/components/brand/gymfox-logo";
import { OnboardingWizard } from "@/modules/onboarding/components/onboarding-wizard";

export default function OnboardingPage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 py-6 sm:px-6">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <GymFoxLogo variant="light" />
        <Link
          href="/login"
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Back to Login
        </Link>
      </header>

      <main className="my-8 flex-1">
        <div className="mx-auto mb-6 max-w-2xl text-center">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Set Up Your Gym
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Configure your organization, first branch, and starting membership plans.
          </p>
        </div>
        <OnboardingWizard />
      </main>

      <footer className="mx-auto flex w-full max-w-4xl justify-center pb-2">
        <MeruBadge className="text-slate-500 [&>span:first-child]:bg-secondary [&>span:first-child]:text-white" />
      </footer>
    </div>
  );
}
