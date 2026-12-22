import { z } from "zod";
import type { InvoiceStatus } from "./utils.ts";

export const manualPaymentMethodSchema = z.enum([
  "cash",
  "upi",
  "card",
  "bank_transfer",
]);

export const createInvoiceSchema = z.object({
  memberName: z.string().trim().min(2, "Member name is required").max(80),
  memberId: z.string().optional(),
  itemLabel: z.string().trim().min(2, "Description is required").max(120),
  subtotal: z.number().min(1, "Subtotal must be greater than 0").max(1_000_000),
  discountAmount: z.number().min(0).max(1_000_000),
  taxAmount: z.number().min(0).max(1_000_000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid due date"),
});

export const recordManualPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice ID required"),
  amount: z.number().min(1, "Payment amount must be greater than 0").max(1_000_000),
  method: manualPaymentMethodSchema,
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type RecordManualPaymentInput = z.infer<typeof recordManualPaymentSchema>;

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  memberName: string;
  itemLabel: string;
  totalAmount: number;
  amountPaid: number;
  dueDate: string;
  status: InvoiceStatus;
}
