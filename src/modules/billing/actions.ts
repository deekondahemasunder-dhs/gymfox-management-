"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getActiveMembership, getAuthContext, isPreviewMode } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createInvoiceSchema,
  recordManualPaymentSchema,
  invoicePaymentStateSchema,
  type InvoiceRecord,
  type CreateInvoiceInput,
  type RecordManualPaymentInput,
} from "./schemas";
import { calculateInvoiceTotal } from "./utils";
import { getStripeConfig } from "./stripe";
import { STRIPE_CHECKOUT_PURPOSE } from "./stripe-events";

const billingRoles = ["gym_owner", "branch_manager", "staff"] as const;

export interface BillingActionResult {
  ok: boolean;
  message?: string;
  invoice?: InvoiceRecord;
  settlement?: z.infer<typeof invoicePaymentStateSchema>;
  checkoutUrl?: string;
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

  if (isPreviewMode()) {
    return { ok: true, message: "Invoice created in local preview mode." };
  }

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, billingRoles);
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
        .eq("status", "active")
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
  const invoiceNumber = `INV-${randomUUID().slice(0, 8).toUpperCase()}`;

  const { data, error } = await supabase
    .from("invoices")
    .insert({
      gym_id: membership.gymId,
      branch_id: branch.id,
      member_id: parsed.data.memberId || null,
      invoice_number: invoiceNumber,
      currency: membership.currency,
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
    return { ok: false, message: "Could not create the invoice for this workspace." };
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
  return {
    ok: true,
    invoice: {
      id: data.id as string,
      invoiceNumber,
      totalAmount,
      amountPaid: 0,
      memberName: parsed.data.memberName,
      itemLabel: parsed.data.itemLabel,
      dueDate: parsed.data.dueDate,
      status: "unpaid",
    },
  };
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

  if (isPreviewMode()) {
    return { ok: true, message: "Manual payment recorded in preview mode." };
  }

  const invoiceId = z.uuid().safeParse(parsed.data.invoiceId);
  if (!invoiceId.success) return { ok: false, message: "Invalid invoice ID." };

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, billingRoles);
  if (!membership) return { ok: false, message: "Insufficient billing permissions." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_manual_invoice_payment", {
    p_gym_id: membership.gymId,
    p_invoice_id: invoiceId.data,
    p_amount: parsed.data.amount,
    p_method: parsed.data.method,
    p_request_id: parsed.data.requestId,
  });
  if (error) {
    if (error.code === "23514" || error.code === "42501" || error.code === "22023") {
      return { ok: false, message: error.message };
    }
    console.error("Manual settlement failed", { code: error.code });
    return { ok: false, message: "Unable to confirm the payment. Retry this request." };
  }

  const settlement = invoicePaymentStateSchema.safeParse(data);
  if (!settlement.success) {
    return { ok: false, message: "Unable to confirm the payment. Retry this request." };
  }
  revalidatePath("/payments");
  revalidatePath("/dashboard");
  return { ok: true, settlement: settlement.data };
}

const checkoutReservationSchema = z.object({
  id: z.uuid(),
  sessionId: z.string().nullable(),
  amountMinor: z.number().int().positive(),
  currency: z.enum(["inr", "usd", "eur", "gbp"]),
  expiresAt: z.string(),
  invoiceNumber: z.string(),
});

export async function startStripeCheckoutAction(invoiceId: string): Promise<BillingActionResult> {
  const invoice = z.uuid().safeParse(invoiceId);
  if (!invoice.success) return { ok: false, message: "Invalid invoice ID." };

  const ctx = await getAuthContext();
  const membership = getActiveMembership(ctx, billingRoles);
  if (!membership) return { ok: false, message: "Insufficient billing permissions." };

  const config = getStripeConfig();
  if (!config || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ok: false, message: "Stripe checkout is unavailable." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("reserve_stripe_checkout", {
    p_gym_id: membership.gymId,
    p_invoice_id: invoice.data,
    p_livemode: config.livemode,
  });
  if (error) {
    if (error.code === "23514" || error.code === "42501") return { ok: false, message: error.message };
    return { ok: false, message: "Could not reserve Stripe checkout." };
  }

  const attempt = checkoutReservationSchema.safeParse(data);
  if (!attempt.success) return { ok: false, message: "Could not reserve Stripe checkout." };

  const reservation = attempt.data;
  const expiresAt = Math.floor(Date.parse(reservation.expiresAt) / 1000);
  if (!reservation.sessionId && expiresAt < Math.floor(Date.now() / 1000) + 1_801) {
    return { ok: false, message: "The checkout reservation is expiring. Try again after it expires." };
  }

  try {
    const session = reservation.sessionId
      ? await config.stripe.checkout.sessions.retrieve(reservation.sessionId)
      : await config.stripe.checkout.sessions.create({
        mode: "payment",
        allowed_payment_method_types: ["card"],
        adaptive_pricing: { enabled: false },
        client_reference_id: reservation.id,
        metadata: { purpose: STRIPE_CHECKOUT_PURPOSE },
        expires_at: expiresAt,
        success_url: config.origin + "/payments",
        cancel_url: config.origin + "/payments",
        line_items: [{
          quantity: 1,
          price_data: {
            currency: reservation.currency,
            unit_amount: reservation.amountMinor,
            product_data: { name: "Gym invoice " + reservation.invoiceNumber },
          },
        }],
      }, { idempotencyKey: "gymfox-checkout-" + reservation.id });

    if (session.status !== "open" || !session.url || session.livemode !== config.livemode) {
      return { ok: false, message: "This checkout is closed. Check the invoice before trying again." };
    }
    if (!reservation.sessionId) {
      const { data: linked, error: linkError } = await createSupabaseAdminClient()
        .rpc("link_stripe_checkout", { p_attempt_id: reservation.id, p_session_id: session.id });
      if (linkError || linked !== true) {
        console.error("Stripe checkout could not be linked", { attemptId: reservation.id, code: linkError?.code });
        return { ok: false, message: "Unable to link Stripe checkout. Retry this request." };
      }
    }
    return { ok: true, checkoutUrl: session.url };
  } catch {
    console.error("Stripe checkout provider request failed", { attemptId: reservation.id });
    return { ok: false, message: "Could not open Stripe checkout. Retry this request." };
  }
}
