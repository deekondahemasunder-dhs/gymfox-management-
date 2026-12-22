import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingSkeleton } from "@/components/feedback/states";
import { isSupabaseConfigured, requireAuth } from "@/lib/auth/session";
import { MeruConsole } from "@/modules/super-admin/components/meru-console";
import type { TenantOverviewRecord } from "@/modules/super-admin/schemas";

const PREVIEW_TENANTS: TenantOverviewRecord[] = [
  {
    id: "gym-1",
    gymName: "IronPeak Fitness Club",
    ownerEmail: "admin@ironpeak.in",
    city: "Bengaluru",
    planTier: "growth",
    status: "active",
    branchesCount: 2,
    membersCount: 487,
    mrr: 4999,
  },
  {
    id: "gym-2",
    gymName: "Pulse CrossFit & Strength",
    ownerEmail: "ops@pulsecrossfit.in",
    city: "Hyderabad",
    planTier: "enterprise",
    status: "active",
    branchesCount: 4,
    membersCount: 920,
    mrr: 9999,
  },
  {
    id: "gym-3",
    gymName: "Apex Barbell Studio",
    ownerEmail: "founder@apexbarbell.in",
    city: "Pune",
    planTier: "starter",
    status: "trial",
    branchesCount: 1,
    membersCount: 84,
    mrr: 1999,
  },
];

async function MeruAuthGate() {
  if (isSupabaseConfigured()) {
    const ctx = await requireAuth();
    if (!ctx.isSuperAdmin) {
      redirect("/dashboard");
    }
  }

  return (
    <MeruConsole
      initialTenants={PREVIEW_TENANTS}
      isDemoMode={!isSupabaseConfigured()}
    />
  );
}

export default function MeruSuperAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6">
          <LoadingSkeleton className="h-16 w-full mb-6" />
          <LoadingSkeleton className="h-64 w-full" />
        </div>
      }
    >
      <MeruAuthGate />
    </Suspense>
  );
}
