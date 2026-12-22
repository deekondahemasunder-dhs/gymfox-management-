import { z } from "zod";

export const createTrainerSchema = z.object({
  fullName: z.string().trim().min(2, "Trainer name is required").max(80),
  phone: z.string().trim().min(7, "Phone number is required").max(20),
  email: z.string().trim().email("Valid email required").optional().or(z.literal("")),
  specializations: z.string().trim().min(2, "Add at least one specialization").max(160),
  commissionRate: z.number().min(0).max(100),
});

export type CreateTrainerInput = z.infer<typeof createTrainerSchema>;

export interface TrainerRecord {
  id: string;
  fullName: string;
  phone: string;
  specializations: string[];
  commissionRate: number;
  activeMembers: number;
  completedSessions: number;
  status: "active" | "inactive";
}

/** Calculate trainer payout for a session fee and commission percentage. */
export function calculateTrainerPayout(
  sessionFee: number,
  commissionRatePct: number,
): number {
  const safeFee = Math.max(0, sessionFee);
  const safePct = Math.min(100, Math.max(0, commissionRatePct));
  return Math.round(((safeFee * safePct) / 100) * 100) / 100;
}
