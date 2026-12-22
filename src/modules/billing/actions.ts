"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createInvoiceSchema,
  recordManualPaymentSchema,
  type CreateInvoiceInput,
  type RecordManualPaymentInput,
} from "./schemas";
import { calculateInvoiceTotal, resolveInvoiceStatus } from "./utils";

export interface BillingActionResult {
  ok: boolean;
  message?: string;
}

export async function createInvoiceAction(
  input: CreateInvoiceInput,
): Promise<BillingActionResult> {
  const parsed = createInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid invoice input",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true, message: "Invoice created in local preview mode." };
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

  const totalAmount = calculateInvoiceTotal(
    parsed.data.subtotal,
    parsed.data.discountAmount,
    parsed.data.taxAmount,
  );
  const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      gym_id: membership.gymId,
      branch_id: branch.id,
      member_id: parsed.data.memberId || null,
      invoice_number: invoiceNumber,
      subtotal: parsed.data.subtotal,
      discount_amount: parsed.data.discountAmount,
      tax_amount: parsed.data.taxAmount,
      total_amount: totalAmount,
      amount_paid: 0,
      due_date: parsed.data.dueDate,
      status: "unpaid",
      line_items: [
        {
          label: parsed.data.itemLabel,
          memberName: parsed.data.memberName,
          amount: parsed.data.subtotal,
        },
      ],
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: error?.message ?? "Failed to create invoice." };
  }

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "invoice.created",
    entityType: "invoice",
    entityId: data.id as string,
    metadata: { invoiceNumber, totalAmount },
  });

  revalidatePath("/payments");
  return { ok: true };
}

export async function recordManualPaymentAction(
  input: RecordManualPaymentInput,
): Promise<BillingActionResult> {
  const parsed = recordManualPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid payment details",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true, message: "Manual payment recorded in preview mode." };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "staff"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: inv, error: invErr } = await supabase
    .from("invoices")
    .select("id, branch_id, total_amount, amount_paid, status")
    .eq("id", parsed.data.invoiceId)
    .eq("gym_id", membership.gymId)
    .single();

  if (invErr || !inv || inv.status === "void") {
    return { ok: false, message: "Invoice not found or voided." };
  }

  const nextPaid = Number(inv.amount_paid) + parsed.data.amount;
  const nextStatus = resolveInvoiceStatus(Number(inv.total_amount), nextPaid);

  const { error: payErr } = await supabase.from("payments").insert({
    gym_id: membership.gymId,
    branch_id: inv.branch_id,
    invoice_id: inv.id,
    amount: parsed.data.amount,
    method: parsed.data.method,
    status: "verified",
    verified_via: "manual_staff",
    recorded_by: ctx.userId,
  });

  if (payErr) {
    return { ok: false, message: payErr.message };
  }

  await supabase
    .from("invoices")
    .update({ amount_paid: nextPaid, status: nextStatus })
    .eq("id", inv.id);

  await writeAuditLog({
    gymId: membership.gymId,
    actorId: ctx.userId,
    action: "payment.manual_recorded",
    entityType: "invoice",
    entityId: inv.id as string,
    metadata: { amount: parsed.data.amount, method: parsed.data.method },
  });

  revalidatePath("/payments");
  revalidatePath("/dashboard");
  return { ok: true };
}
