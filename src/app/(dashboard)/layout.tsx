import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import {
  isSupabaseConfigured,
  requireAuth,
} from "@/lib/auth/session";

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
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
