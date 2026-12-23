"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

  if (isPreviewMode()) {
    return { ok: true };
  }
  if (!z.uuid().safeParse(gymId).success) {
    return { ok: false, message: "Invalid gym ID." };
  }

  const ctx = await getAuthContext();
  if (!ctx?.isSuperAdmin) {
    return { ok: false, message: "MERU Super Admin privileges required." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("set_meru_gym_status", {
    p_gym_id: gymId,
    p_status: nextStatus,
  });

  if (error) {
    return { ok: false, message: "Could not update the gym status." };
  }

  revalidatePath("/meru");
  return { ok: true };
}
