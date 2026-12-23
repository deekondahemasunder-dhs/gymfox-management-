import { z } from "zod";

export const memberStatusSchema = z.enum([
  "active",
  "expiring",
  "expired",
  "frozen",
  "inactive",
]);

export type MemberStatus = z.infer<typeof memberStatusSchema>;
export type MemberPaymentStatus = "paid" | "partial" | "unpaid" | "none";

export const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  phone: z.string().trim().min(7, "Valid phone number is required").max(20),
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .optional()
    .or(z.literal("")),
  gender: z.enum(["male", "female", "other"]),
  bloodGroup: z.union([z.enum(bloodGroups), z.literal("")]).optional(),
  address: z.string().trim().max(240, "Address must be 240 characters or fewer").optional(),
  planId: z.string().trim().min(1, "Select a membership plan"),
  startDate: z.iso.date("Invalid start date"),
});

export type CreateMemberInput = z.infer<typeof createMemberSchema>;

export const enrollmentQuoteSchema = z.object({
  requestId: z.uuid(),
  planMinor: z.number().int().min(0).max(100_000_000),
  setupMinor: z.number().int().min(0).max(10_000_000),
  durationDays: z.number().int().min(1).max(1825),
  currency: z.string().regex(/^[A-Z]{3}$/),
});

export type EnrollmentQuote = z.infer<typeof enrollmentQuoteSchema>;

export interface MemberRecord {
  id: string;
  memberCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  planName: string;
  endDate: string;
  status: MemberStatus;
  paymentStatus: MemberPaymentStatus;
  invoiceId?: string;
  bloodGroup?: string | null;
  address?: string | null;
}
