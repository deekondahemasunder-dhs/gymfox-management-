"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createEnquirySchema,
  enquiryStageSchema,
  type CreateEnquiryInput,
  type EnquiryStage,
} from "./schemas";

export interface CrmActionResult {
  ok: boolean;
  message?: string;
}

export async function createEnquiryAction(
  input: CreateEnquiryInput,
): Promise<CrmActionResult> {
  const parsed = createEnquirySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid enquiry details",
    };
  }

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
    return { ok: false, message: "No active branch found." };
  }

  const { error } = await supabase.from("enquiries").insert({
    gym_id: membership.gymId,
    branch_id: branch.id,
    full_name: parsed.data.fullName,
    phone: parsed.data.phone,
    email: parsed.data.email || null,
    source: parsed.data.source,
    notes: parsed.data.notes || null,
    assigned_to: ctx.userId,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/crm");
  return { ok: true };
}

export async function updateEnquiryStageAction(
  enquiryId: string,
  stage: EnquiryStage,
): Promise<CrmActionResult> {
  if (!enquiryStageSchema.safeParse(stage).success) {
    return { ok: false, message: "Invalid stage" };
  }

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
  const { error } = await supabase
    .from("enquiries")
    .update({ stage })
    .eq("id", enquiryId)
    .eq("gym_id", membership.gymId);

  if (error) return { ok: false, message: error.message };

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: `enquiry.stage_${stage}`,
    entityType: "enquiry",
    entityId: enquiryId,
  });

  revalidatePath("/crm");
  return { ok: true };
}
