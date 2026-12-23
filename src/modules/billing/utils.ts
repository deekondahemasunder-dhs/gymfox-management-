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
