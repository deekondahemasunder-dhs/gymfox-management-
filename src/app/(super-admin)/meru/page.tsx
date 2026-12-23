import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoadingSkeleton } from "@/components/feedback/states";
import { isPreviewMode, requireAuth } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
  if (isPreviewMode()) {
    return <MeruConsole initialTenants={PREVIEW_TENANTS} isDemoMode />;
  }

  const ctx = await requireAuth();
  if (!ctx.isSuperAdmin) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("gyms")
    .select("id, name, status, saas_plan, owner:profiles!gyms_owner_id_fkey(email), branches(city, is_default), members(count)")
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load the MERU tenant directory.");

  const tenants: TenantOverviewRecord[] = data.map((gym) => {
    const owner = Array.isArray(gym.owner) ? gym.owner[0] : gym.owner;
    const branch = gym.branches.find((location) => location.is_default) ?? gym.branches[0];
    return {
      id: gym.id,
      gymName: gym.name,
      status: gym.status,
      planTier: gym.saas_plan,
      ownerEmail: owner?.email ?? "",
      city: branch?.city ?? "",
      branchesCount: gym.branches.length,
      membersCount: gym.members[0]?.count ?? 0,
      mrr: null,
    };
  });
  return <MeruConsole initialTenants={tenants} isDemoMode={false} />;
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
