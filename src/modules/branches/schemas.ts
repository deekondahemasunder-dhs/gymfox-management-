import { z } from "zod";

export const createBranchSchema = z.object({
  name: z.string().trim().min(2, "Branch name is required").max(80),
  code: z.string().trim().min(2, "Branch code is required").max(16),
  city: z.string().trim().min(2, "City is required").max(60),
  address: z.string().trim().min(4, "Address is required").max(200),
  phone: z.string().trim().min(7, "Phone is required").max(20),
});

export type CreateBranchInput = z.infer<typeof createBranchSchema>;

export interface BranchRecord {
  id: string;
  name: string;
  code: string;
  city: string;
  address: string;
  phone: string;
  isDefault: boolean;
  status: "active" | "inactive";
  memberCount: number;
  monthlyRevenue: number;
}
