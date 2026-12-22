"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createBranchSchema, type CreateBranchInput } from "./schemas";

export interface BranchActionResult {
  ok: boolean;
  message?: string;
}

export async function createBranchAction(
  input: CreateBranchInput,
): Promise<BranchActionResult> {
  const parsed = createBranchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid branch details",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) => m.role === "gym_owner");
  if (!ctx || !membership) {
    return { ok: false, message: "Only gym owners can create branches." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("branches")
    .insert({
      gym_id: membership.gymId,
      name: parsed.data.name,
      code: parsed.data.code.toUpperCase(),
      city: parsed.data.city,
      address: parsed.data.address,
      phone: parsed.data.phone,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: error?.message ?? "Failed to create branch." };
  }

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "branch.created",
    entityType: "branch",
    entityId: data.id as string,
    metadata: { name: parsed.data.name, city: parsed.data.city },
  });

  revalidatePath("/branches");
  return { ok: true };
}
