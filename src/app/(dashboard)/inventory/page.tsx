import { notFound } from "next/navigation";
import { isPreviewMode } from "@/lib/auth/session";
import { InventoryManager } from "@/modules/inventory/components/inventory-manager";
import type { ProductRecord } from "@/modules/inventory/schemas";

const PREVIEW_PRODUCTS: ProductRecord[] = [
  {
    id: "prod-1",
    sku: "SUP-WHEY-2KG",
    name: "Whey Protein Isolate 2kg",
    category: "Supplements",
    sellingPrice: 4800,
    stockQty: 14,
    lowStockThreshold: 5,
  },
  {
    id: "prod-2",
    sku: "SUP-CREA-250",
    name: "Creatine Monohydrate 250g",
    category: "Supplements",
    sellingPrice: 950,
    stockQty: 3,
    lowStockThreshold: 5,
  },
  {
    id: "prod-3",
    sku: "GEAR-BELT-PRO",
    name: "Leather Lifting Belt",
    category: "Gear",
    sellingPrice: 1850,
    stockQty: 8,
    lowStockThreshold: 3,
  },
  {
    id: "prod-4",
    sku: "BEV-BCAA-CAN",
    name: "Electrolyte BCAA Drink",
    category: "Beverages",
    sellingPrice: 150,
    stockQty: 4,
    lowStockThreshold: 10,
  },
];

export default function InventoryPage() {
  if (!isPreviewMode()) notFound();
  return <InventoryManager initialProducts={PREVIEW_PRODUCTS} currency="INR" />;
}
