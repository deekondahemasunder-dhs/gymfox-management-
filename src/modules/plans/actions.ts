"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  membershipPlanSchema,
  type MembershipPlanInput,
} from "./schemas";

export interface PlanActionResult {
  ok: boolean;
  message?: string;
}

export async function createPlanAction(
  input: MembershipPlanInput,
): Promise<PlanActionResult> {
  const parsed = membershipPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid plan details",
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: true,
      message: "Plan added in local preview mode.",
    };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions to create plans." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("membership_plans")
    .insert({
      gym_id: membership.gymId,
      branch_id: membership.branchId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      duration_days: parsed.data.durationDays,
      price: parsed.data.price,
      setup_fee: parsed.data.setupFee,
      freeze_days_allowed: parsed.data.freezeDaysAllowed,
    })
    .select("id")
    .single();

  if (error) {
    return { ok: false, message: error.message };
  }

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "plan.created",
    entityType: "membership_plan",
    entityId: data.id as string,
    metadata: { name: parsed.data.name, price: parsed.data.price },
  });

  revalidatePath("/plans");
  return { ok: true };
}

export async function togglePlanStatusAction(
  planId: string,
  nextActive: boolean,
): Promise<PlanActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("membership_plans")
    .update({ is_active: nextActive })
    .eq("id", planId)
    .eq("gym_id", membership.gymId);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/plans");
  return { ok: true };
}
