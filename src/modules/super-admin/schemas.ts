import { z } from "zod";

export const tenantStatusSchema = z.enum(["active", "trial", "suspended"]);
export const saasTierSchema = z.enum(["starter", "growth", "enterprise"]);

export type TenantStatus = z.infer<typeof tenantStatusSchema>;
export type SaasTier = z.infer<typeof saasTierSchema>;

export interface TenantOverviewRecord {
  id: string;
  gymName: string;
  ownerEmail: string;
  city: string;
  planTier: SaasTier;
  status: TenantStatus;
  branchesCount: number;
  membersCount: number;
  mrr: number | null;
}
