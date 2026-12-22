import { Suspense, type ReactNode } from "react";
import { LoadingSkeleton } from "@/components/feedback/states";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { isSupabaseConfigured, requireAuth } from "@/lib/auth/session";

async function DashboardAuthGate({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return (
      <DashboardShell
        gymName="IronPeak Fitness (Preview)"
        userName="Admin"
        isDemoMode
      >
        {children}
      </DashboardShell>
    );
  }

  const ctx = await requireAuth();
  const active = ctx.memberships[0];

  return (
    <DashboardShell
      gymName={active?.gymName ?? "GYMFOX Studio"}
      userName={ctx.fullName || ctx.email || "Admin"}
      isDemoMode={false}
    >
      {children}
    </DashboardShell>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <LoadingSkeleton className="h-12 w-48 mb-6" />
          <LoadingSkeleton className="h-64 w-full" />
        </div>
      }
    >
      <DashboardAuthGate>{children}</DashboardAuthGate>
    </Suspense>
  );
}
