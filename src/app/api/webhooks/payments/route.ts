import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/security/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolveInvoiceStatus, verifyWebhookSignature } from "@/modules/billing/utils";

const webhookPayloadSchema = z.object({
  provider: z.enum(["razorpay", "stripe"]),
  providerPaymentId: z.string().min(3),
  invoiceId: z.string().uuid(),
  gymId: z.string().uuid(),
  branchId: z.string().uuid(),
  amount: z.number().positive(),
  status: z.enum(["verified", "failed"]),
});

/**
 * Signature-verified, idempotent payment webhook handler.
 * Online gateway payments can ONLY be marked verified here.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const sig = request.headers.get("x-gymfox-signature");
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;

  if (!verifyWebhookSignature(rawBody, sig, secret)) {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 401 },
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = webhookPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("payments")
    .select("id")
    .eq("provider_payment_id", parsed.data.providerPaymentId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  const { data: invoice } = await admin
    .from("invoices")
    .select("id, total_amount, amount_paid, status")
    .eq("id", parsed.data.invoiceId)
    .eq("gym_id", parsed.data.gymId)
    .single();

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  await admin.from("payments").insert({
    gym_id: parsed.data.gymId,
    branch_id: parsed.data.branchId,
    invoice_id: parsed.data.invoiceId,
    amount: parsed.data.amount,
    method: "online_gateway",
    provider: parsed.data.provider,
    provider_payment_id: parsed.data.providerPaymentId,
    status: parsed.data.status,
    verified_via: "webhook",
  });

  if (parsed.data.status === "verified") {
    const nextPaid = Number(invoice.amount_paid) + parsed.data.amount;
    const nextStatus = resolveInvoiceStatus(
      Number(invoice.total_amount),
      nextPaid,
      invoice.status === "void",
    );

    await admin
      .from("invoices")
      .update({ amount_paid: nextPaid, status: nextStatus })
      .eq("id", invoice.id);
  }

  await writeAuditLog({
    gymId: parsed.data.gymId,
    action: `payment.webhook_${parsed.data.status}`,
    entityType: "invoice",
    entityId: parsed.data.invoiceId,
    metadata: {
      provider: parsed.data.provider,
      providerPaymentId: parsed.data.providerPaymentId,
      amount: parsed.data.amount,
    },
  });

  return NextResponse.json({ ok: true });
}
