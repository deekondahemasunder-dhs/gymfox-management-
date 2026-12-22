import { z } from "zod";

export const membershipPlanSchema = z.object({
  name: z.string().trim().min(2, "Plan name must be at least 2 characters").max(60),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  durationDays: z.number().int().min(1, "Duration must be at least 1 day").max(1825),
  price: z.number().min(0, "Price cannot be negative").max(1_000_000),
  setupFee: z.number().min(0).max(100_000),
  freezeDaysAllowed: z.number().int().min(0).max(365),
});

export type MembershipPlanInput = z.infer<typeof membershipPlanSchema>;

export interface MembershipPlanRecord {
  id: string;
  name: string;
  description: string | null;
  durationDays: number;
  price: number;
  setupFee: number;
  freezeDaysAllowed: number;
  isActive: boolean;
}
