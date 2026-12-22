"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createTrainerSchema, type CreateTrainerInput } from "./schemas";

export interface TrainerActionResult {
  ok: boolean;
  message?: string;
}

export async function createTrainerAction(
  input: CreateTrainerInput,
): Promise<TrainerActionResult> {
  const parsed = createTrainerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid trainer details",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true, message: "Trainer added in local preview mode." };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager"].includes(m.role),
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

  const specs = parsed.data.specializations
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const { data, error } = await supabase
    .from("trainers")
    .insert({
      gym_id: membership.gymId,
      branch_id: branch.id,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      specializations: specs,
      commission_rate: parsed.data.commissionRate,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: error?.message ?? "Failed to create trainer." };
  }

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "trainer.created",
    entityType: "trainer",
    entityId: data.id as string,
  });

  revalidatePath("/trainers");
  return { ok: true };
}
