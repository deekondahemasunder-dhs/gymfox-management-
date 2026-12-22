import { z } from "zod";

export const enquiryStageSchema = z.enum([
  "new",
  "contacted",
  "trial_scheduled",
  "negotiation",
  "converted",
  "lost",
]);

export type EnquiryStage = z.infer<typeof enquiryStageSchema>;

export const createEnquirySchema = z.object({
  fullName: z.string().trim().min(2, "Lead name is required").max(80),
  phone: z.string().trim().min(7, "Phone number is required").max(20),
  email: z.string().trim().email("Valid email required").optional().or(z.literal("")),
  source: z.enum(["walk_in", "phone", "instagram", "referral", "marketplace"]),
  notes: z.string().trim().max(300).optional(),
});

export type CreateEnquiryInput = z.infer<typeof createEnquirySchema>;

export interface EnquiryRecord {
  id: string;
  fullName: string;
  phone: string;
  source: "walk_in" | "phone" | "instagram" | "referral" | "marketplace";
  stage: EnquiryStage;
  notes: string | null;
  createdAt: string;
}
