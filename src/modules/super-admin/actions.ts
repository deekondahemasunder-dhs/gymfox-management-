"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { tenantStatusSchema, type TenantStatus } from "./schemas";

export interface SuperAdminActionResult {
  ok: boolean;
  message?: string;
}

export async function toggleTenantStatusAction(
  gymId: string,
  nextStatus: TenantStatus,
): Promise<SuperAdminActionResult> {
  if (!tenantStatusSchema.safeParse(nextStatus).success) {
    return { ok: false, message: "Invalid tenant status" };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  if (!ctx?.isSuperAdmin) {
    return { ok: false, message: "MERU Super Admin privileges required." };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("gyms")
    .update({ status: nextStatus })
    .eq("id", gymId);

  if (error) {
    return { ok: false, message: error.message };
  }

  await writeAuditLog({
    gymId,
    actorId: ctx.userId,
    action: `meru.tenant_${nextStatus}`,
    entityType: "gym",
    entityId: gymId,
  });

  revalidatePath("/meru");
  return { ok: true };
}
