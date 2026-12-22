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
  planId: z.string().trim().min(1, "Select a membership plan"),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date"),
});

export type CreateMemberInput = z.infer<typeof createMemberSchema>;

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
}
