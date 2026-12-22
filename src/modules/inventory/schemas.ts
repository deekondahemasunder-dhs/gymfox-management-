import { z } from "zod";

export const createProductSchema = z.object({
  sku: z.string().trim().min(2, "SKU is required").max(40),
  name: z.string().trim().min(2, "Product name is required").max(80),
  category: z.string().trim().min(2).max(40),
  costPrice: z.number().min(0).max(1_000_000),
  sellingPrice: z.number().min(0).max(1_000_000),
  stockQty: z.number().int().min(0).max(100_000),
  lowStockThreshold: z.number().int().min(0).max(10_000),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;

export interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  category: string;
  sellingPrice: number;
  stockQty: number;
  lowStockThreshold: number;
}

/** Calculate resulting stock quantity, preventing negative stock. */
export function calculateStockAfterMovement(
  currentQty: number,
  delta: number,
): number {
  return Math.max(0, currentQty + delta);
}

/** Determine whether a product is at or below its low-stock threshold. */
export function isLowStock(stockQty: number, threshold: number): boolean {
  return stockQty <= threshold;
}
