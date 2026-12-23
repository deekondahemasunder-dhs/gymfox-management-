import { z } from "zod";
import type { InvoiceStatus } from "./utils.ts";

export const manualPaymentMethodSchema = z.enum([
  "cash",
  "upi",
  "card",
  "bank_transfer",
]);

const money = z.number().nonnegative().max(1_000_000).multipleOf(0.01);

export const createInvoiceSchema = z.object({
  memberName: z.string().trim().min(2, "Member name is required").max(80),
  memberId: z.uuid().optional(),
  itemLabel: z.string().trim().min(2, "Description is required").max(120),
  subtotal: money.min(0.01, "Subtotal must be greater than 0"),
  discountAmount: money,
  taxAmount: money,
  dueDate: z.iso.date("Invalid due date"),
}).refine((input) => input.discountAmount <= input.subtotal, {
  path: ["discountAmount"],
  message: "Discount cannot exceed the subtotal.",
});

export const recordManualPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice ID required"),
  amount: money.min(0.01, "Payment amount must be greater than 0"),
  method: manualPaymentMethodSchema,
  requestId: z.uuid(),
});

export const invoicePaymentStateSchema = z.object({
  amountPaid: z.number(),
  status: z.enum(["unpaid", "partial", "paid", "void", "draft"]),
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
