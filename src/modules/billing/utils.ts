import { createHmac, timingSafeEqual } from "node:crypto";

export type InvoiceStatus = "draft" | "unpaid" | "partial" | "paid" | "void";

/** Compute invoice total with bounded discount and non-negative floor. */
export function calculateInvoiceTotal(
  subtotal: number,
  discountAmount: number = 0,
  taxAmount: number = 0,
): number {
  const safeSub = Math.max(0, subtotal);
  const safeDiscount = Math.min(safeSub, Math.max(0, discountAmount));
  const safeTax = Math.max(0, taxAmount);
  return Math.round((safeSub - safeDiscount + safeTax) * 100) / 100;
}

/** Derive invoice status from total_amount and amount_paid. */
export function resolveInvoiceStatus(
  totalAmount: number,
  amountPaid: number,
  isVoid: boolean = false,
): InvoiceStatus {
  if (isVoid) return "void";
  if (amountPaid <= 0) return "unpaid";
  if (amountPaid >= totalAmount) return "paid";
  return "partial";
}

/** Verify an HMAC-SHA256 webhook signature using constant-time comparison. */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHex: string | null | undefined,
  secret: string | undefined,
): boolean {
  if (!signatureHex || !secret) return false;

  const expectedHex = createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const actualBuf = Buffer.from(signatureHex.trim(), "utf8");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(actualBuf, expectedBuf);
}
