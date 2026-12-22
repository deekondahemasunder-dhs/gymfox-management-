"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createMemberSchema, type CreateMemberInput } from "./schemas";
import { calculateSubscriptionEndDate } from "./utils";

export interface MemberActionResult {
  ok: boolean;
  message?: string;
}

export async function createMemberAction(
  input: CreateMemberInput,
): Promise<MemberActionResult> {
  const parsed = createMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid member details",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true, message: "Member added in local preview mode." };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "staff"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions to add members." };
  }

  const supabase = await createSupabaseServerClient();

  const { data: branch } = membership.branchId
    ? { data: { id: membership.branchId } }
    : await supabase
        .from("branches")
        .select("id")
        .eq("gym_id", membership.gymId)
        .eq("is_default", true)
        .limit(1)
        .single();

  if (!branch?.id) {
    return { ok: false, message: "No active branch found for this gym." };
  }

  const { data: plan } = await supabase
    .from("membership_plans")
    .select("id, duration_days")
    .eq("id", parsed.data.planId)
    .eq("gym_id", membership.gymId)
    .single();

  if (!plan) {
    return { ok: false, message: "Selected membership plan not found." };
  }

  const memberCode = `GF-${Math.floor(1000 + Math.random() * 9000)}`;
  const endDate = calculateSubscriptionEndDate(
    parsed.data.startDate,
    Number(plan.duration_days),
  );

  const { data: member, error: memberErr } = await supabase
    .from("members")
    .insert({
      gym_id: membership.gymId,
      branch_id: branch.id,
      member_code: memberCode,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      gender: parsed.data.gender,
      status: "active",
    })
    .select("id")
    .single();

  if (memberErr || !member) {
    return { ok: false, message: memberErr?.message ?? "Failed to create member." };
  }

  await supabase.from("member_subscriptions").insert({
    gym_id: membership.gymId,
    branch_id: branch.id,
    member_id: member.id,
    plan_id: plan.id,
    start_date: parsed.data.startDate,
    end_date: endDate,
    status: "active",
  });

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "member.created",
    entityType: "member",
    entityId: member.id as string,
    metadata: { memberCode, planId: plan.id },
  });

  revalidatePath("/members");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function toggleFreezeMemberAction(
  memberId: string,
  freeze: boolean,
): Promise<MemberActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "staff"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const nextStatus = freeze ? "frozen" : "active";

  const { error } = await supabase
    .from("members")
    .update({ status: nextStatus })
    .eq("id", memberId)
    .eq("gym_id", membership.gymId);

  if (error) {
    return { ok: false, message: error.message };
  }

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: freeze ? "member.frozen" : "member.unfrozen",
    entityType: "member",
    entityId: memberId,
  });

  revalidatePath("/members");
  return { ok: true };
}
