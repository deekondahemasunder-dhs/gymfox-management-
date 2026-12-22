"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  calculateStockAfterMovement,
  createProductSchema,
  type CreateProductInput,
} from "./schemas";

export interface InventoryActionResult {
  ok: boolean;
  message?: string;
}

export async function createProductAction(
  input: CreateProductInput,
): Promise<InventoryActionResult> {
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid product details",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "staff"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: branch } = membership.branchId
    ? { data: { id: membership.branchId } }
    : await supabase
        .from("branches")
        .select("id")
        .eq("gym_id", membership.gymId)
        .eq("is_default", true)
        .limit(1)
        .single();

  if (!branch?.id) {
    return { ok: false, message: "No active branch found." };
  }

  const { error } = await supabase.from("products").insert({
    gym_id: membership.gymId,
    branch_id: branch.id,
    sku: parsed.data.sku,
    name: parsed.data.name,
    category: parsed.data.category,
    cost_price: parsed.data.costPrice,
    selling_price: parsed.data.sellingPrice,
    stock_qty: parsed.data.stockQty,
    low_stock_threshold: parsed.data.lowStockThreshold,
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/inventory");
  return { ok: true };
}

export async function adjustStockAction(
  productId: string,
  delta: number,
  movementType: "sale" | "restock" | "adjustment",
): Promise<InventoryActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "staff"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: prod } = await supabase
    .from("products")
    .select("id, branch_id, stock_qty")
    .eq("id", productId)
    .eq("gym_id", membership.gymId)
    .single();

  if (!prod) {
    return { ok: false, message: "Product not found." };
  }

  const nextQty = calculateStockAfterMovement(Number(prod.stock_qty), delta);

  await supabase
    .from("products")
    .update({ stock_qty: nextQty })
    .eq("id", prod.id);

  await supabase.from("stock_movements").insert({
    gym_id: membership.gymId,
    branch_id: prod.branch_id,
    product_id: prod.id,
    movement_type: movementType,
    delta,
    recorded_by: ctx.userId,
  });

  revalidatePath("/inventory");
  return { ok: true };
}
