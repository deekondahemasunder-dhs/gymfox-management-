import { getActiveMembership, getAuthContext, isPreviewMode, requireWorkspaceRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PlansManager } from "@/modules/plans/components/plans-manager";
import type { MembershipPlanRecord } from "@/modules/plans/schemas";

const PREVIEW_PLANS: MembershipPlanRecord[] = [
  {
    id: "p-1",
    name: "Monthly",
    description: "Full gym access & locker room",
    durationDays: 30,
    price: 1500,
    setupFee: 0,
    freezeDaysAllowed: 3,
    isActive: true,
  },
  {
    id: "p-2",
    name: "Quarterly",
    description: "Gym access + 1 fitness assessment",
    durationDays: 90,
    price: 4000,
    setupFee: 0,
    freezeDaysAllowed: 10,
    isActive: true,
  },
  {
    id: "p-3",
    name: "Half Yearly",
    description: "All classes + diet consultation",
    durationDays: 180,
    price: 7500,
    setupFee: 0,
    freezeDaysAllowed: 20,
    isActive: true,
  },
  {
    id: "p-4",
    name: "Yearly",
    description: "All-branch access + priority booking",
    durationDays: 365,
    price: 13500,
    setupFee: 0,
    freezeDaysAllowed: 30,
    isActive: true,
  },
];

export default async function PlansPage() {
  await requireWorkspaceRole(["gym_owner", "branch_manager", "staff"]);
  let plans: MembershipPlanRecord[] = isPreviewMode() ? PREVIEW_PLANS : [];
  let currency = "INR";

  if (!isPreviewMode()) {
    const ctx = await getAuthContext();
    const activeGym = getActiveMembership(ctx);
    if (activeGym) {
      currency = activeGym.currency;
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase
        .from("membership_plans")
        .select(
          "id, name, description, duration_days, price, setup_fee, freeze_days_allowed, is_active",
        )
        .eq("gym_id", activeGym.gymId)
        .order("created_at", { ascending: false });

      plans = (data ?? []).map((row) => ({
        id: row.id as string,
        name: row.name as string,
        description: (row.description as string | null) ?? null,
        durationDays: Number(row.duration_days),
        price: Number(row.price),
        setupFee: Number(row.setup_fee),
        freezeDaysAllowed: Number(row.freeze_days_allowed),
        isActive: Boolean(row.is_active),
      }));
    }
  }

  return <PlansManager initialPlans={plans} currency={currency} />;
}
