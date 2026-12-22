import { z } from "zod";

export const trialEnquirySchema = z.object({
  gymId: z.string().min(1),
  gymName: z.string().min(1),
  fullName: z.string().trim().min(2, "Your name is required").max(80),
  phone: z.string().trim().min(7, "Valid phone number is required").max(20),
  email: z.string().trim().email("Valid email required").optional().or(z.literal("")),
  notes: z.string().trim().max(240).optional(),
  website: z.string().max(0, "Spam detected").optional().or(z.literal("")),
});

export type TrialEnquiryInput = z.infer<typeof trialEnquirySchema>;

export interface MarketplaceGymCard {
  gymId: string;
  name: string;
  headline: string;
  city: string;
  area: string;
  amenities: string[];
  startingPrice: number;
  currency: string;
}
