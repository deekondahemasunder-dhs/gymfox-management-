"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createMemberSchema, enrollmentQuoteSchema, type CreateMemberInput, type EnrollmentQuote } from "./schemas";
import { getEnrollmentBranchId } from "./enrollment-branch";


const enrollmentResult = z.object({
  id: z.uuid(),
  memberCode: z.string(),
  planName: z.string(),
  endDate: z.iso.date(),
  invoiceId: z.uuid(),
  total: z.number().nonnegative(),
});

export interface MemberActionResult {
  ok: boolean;
  message?: string;
  enrollment?: z.infer<typeof enrollmentResult>;
}

export async function createMemberAction(
  input: CreateMemberInput,
  review: EnrollmentQuote,
): Promise<MemberActionResult> {
  const parsed = createMemberSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid member details",
    };
  }

  if (isPreviewMode()) {
    return { ok: false, message: "Open a connected workspace to save this enrollment." };
  }
  const quote = enrollmentQuoteSchema.safeParse(review);
  if (!quote.success) return { ok: false, message: "Review the membership and fee before enrolling." };

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager", "staff"]);
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions to add members." };
  }

  const supabase = await createSupabaseServerClient();

  const branchId = await getEnrollmentBranchId(supabase, membership);

  if (!branchId) {
    return { ok: false, message: "No active branch found for this gym." };
  }

  const planId = z.uuid().safeParse(parsed.data.planId);
  if (!planId.success) return { ok: false, message: "Select a valid membership plan." };

  const { data, error } = await supabase.rpc("enroll_gym_member_with_invoice", {
    p_gym_id: membership.gymId,
    p_branch_id: branchId,
    p_plan_id: planId.data,
    p_name: parsed.data.fullName,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email || null,
    p_gender: parsed.data.gender,
    p_start_date: parsed.data.startDate,
    p_blood_group: parsed.data.bloodGroup || null,
    p_address: parsed.data.address || null,
    p_request_id: quote.data.requestId,
    p_plan_minor: quote.data.planMinor,
    p_setup_minor: quote.data.setupMinor,
    p_duration_days: quote.data.durationDays,
    p_currency: quote.data.currency,
  });

  if (error) {
    return {
      ok: false,
      message: ["42501", "22023"].includes(error.code) ? error.message : "Could not enroll the member.",
    };
  }

  const result = enrollmentResult.safeParse(data);
  if (!result.success) return { ok: false, message: "Could not confirm member enrollment." };
  revalidatePath("/members");
  revalidatePath("/dashboard");
  revalidatePath("/payments");
  return { ok: true, enrollment: result.data };
}

export async function toggleFreezeMemberAction(
  memberId: string,
  freeze: boolean,
): Promise<MemberActionResult> {
  if (isPreviewMode()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager", "staff"]);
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
