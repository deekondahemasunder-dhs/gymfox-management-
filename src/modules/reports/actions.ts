"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createExpenseSchema, type CreateExpenseInput } from "./schemas";

export interface ReportActionResult {
  ok: boolean;
  message?: string;
}

export async function createExpenseAction(
  input: CreateExpenseInput,
): Promise<ReportActionResult> {
  const parsed = createExpenseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid expense details",
    };
  }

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

  const { data, error } = await supabase
    .from("expenses")
    .insert({
      gym_id: membership.gymId,
      branch_id: branch.id,
      category: parsed.data.category,
      title: parsed.data.title,
      amount: parsed.data.amount,
      expense_date: parsed.data.expenseDate,
      recorded_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: error?.message ?? "Failed to record expense." };
  }

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "expense.created",
    entityType: "expense",
    entityId: data.id as string,
    metadata: { category: parsed.data.category, amount: parsed.data.amount },
  });

  revalidatePath("/reports");
  return { ok: true };
}
