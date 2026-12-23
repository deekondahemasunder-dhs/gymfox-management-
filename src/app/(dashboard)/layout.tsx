import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { LoadingSkeleton } from "@/components/feedback/states";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getActiveMembership, isPreviewMode, requireAuth, resolvePostAuthRoute } from "@/lib/auth/session";

async function DashboardAuthGate({ children }: { children: ReactNode }) {
  if (isPreviewMode()) {
    return (
      <DashboardShell
        gymName="GYMFOX Preview"
        userName=""
        userRole="gym_owner"
        isDemoMode
      >
        {children}
      </DashboardShell>
    );
  }

  const ctx = await requireAuth();
  const active = getActiveMembership(ctx);
  if (!active || active.role === "member") {
    redirect(resolvePostAuthRoute(ctx));
  }

  return (
    <DashboardShell
      gymName={active.gymName}
      userName={ctx.fullName || ctx.email || "Admin"}
      userRole={active.role}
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
          <LoadingSkeleton className="mb-6 h-12 w-48" />
          <LoadingSkeleton className="h-64 w-full" />
        </div>
      }
    >
      <DashboardAuthGate>{children}</DashboardAuthGate>
    </Suspense>
  );
}
