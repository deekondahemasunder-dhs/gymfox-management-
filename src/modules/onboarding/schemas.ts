import { z } from "zod";

export const onboardingPlanSchema = z.object({
  name: z.string().trim().min(2, "Plan name required").max(60),
  durationDays: z.number().int().min(1).max(1825),
  price: z.number().min(0).max(1_000_000),
  enabled: z.boolean(),
});

export const onboardingSchema = z.object({
  gymName: z.string().trim().min(2, "Enter your gym name").max(100),
  currency: z.enum(["INR", "USD", "AED", "GBP", "EUR"]),
  timezone: z.string().trim().min(3).max(64),
  branchName: z.string().trim().min(2, "Enter branch name").max(80),
  branchCity: z.string().trim().min(2, "Enter city").max(60),
  branchAddress: z.string().trim().min(4, "Enter branch address").max(200),
  branchPhone: z.string().trim().min(7, "Enter branch phone").max(20),
  plans: z.array(onboardingPlanSchema).min(1, "Select at least one plan"),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** Generate a URL-safe tenant slug from a gym name. */
export function slugifyGymName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "gym"}-${suffix}`;
}
