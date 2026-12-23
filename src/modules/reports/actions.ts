"use server";

import { revalidatePath } from "next/cache";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createExpenseSchema, type CreateExpenseInput, type ExpenseRecord } from "./schemas";

export interface ReportActionResult {
  ok: boolean;
  message?: string;
  expense?: ExpenseRecord;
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

  if (isPreviewMode()) {
    return { ok: false, message: "Sign in to record expenses." };
  }

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, ["gym_owner", "branch_manager"]);
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  let lookup = supabase.from("branches").select("id,name").eq("gym_id", membership.gymId)
    .eq("status", "active").eq("name", parsed.data.branchName);
  if (membership.branchId) lookup = lookup.eq("id", membership.branchId);
  const { data: branch } = await lookup.maybeSingle();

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
    return { ok: false, message: "Failed to record expense." };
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
  return { ok: true, expense: { ...parsed.data, id: data.id, branchName: branch.name } };
}
