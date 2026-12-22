"use client";

import { useMemo, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Minus, Package, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DataTable,
  DataTableBody,
  DataTableHead,
  DataTableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/utils";
import {
  adjustStockAction,
  createProductAction,
} from "@/modules/inventory/actions";
import {
  calculateStockAfterMovement,
  createProductSchema,
  isLowStock,
  type CreateProductInput,
  type ProductRecord,
} from "@/modules/inventory/schemas";

export function InventoryManager({
  initialProducts,
  currency,
}: {
  initialProducts: ProductRecord[];
  currency: string;
}) {
  const [products, setProducts] = useState<ProductRecord[]>(initialProducts);
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const lowStockCount = useMemo(
    () =>
      products.filter((p) => isLowStock(p.stockQty, p.lowStockThreshold))
        .length,
    [products],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
    defaultValues: {
      sku: "",
      name: "",
      category: "Supplements",
      costPrice: 1500,
      sellingPrice: 2200,
      stockQty: 10,
      lowStockThreshold: 5,
    },
  });

  const onCreate = (values: CreateProductInput) => {
    startTransition(async () => {
      const res = await createProductAction(values);
      if (res.ok) {
        setProducts((prev) => [
          {
            id: `prod-${Date.now()}`,
            sku: values.sku,
            name: values.name,
            category: values.category,
            sellingPrice: values.sellingPrice,
            stockQty: values.stockQty,
            lowStockThreshold: values.lowStockThreshold,
          },
          ...prev,
        ]);
        reset();
        setShowForm(false);
      }
    });
  };

  const onAdjust = (
    product: ProductRecord,
    delta: number,
    movementType: "sale" | "restock",
  ) => {
    startTransition(async () => {
      const res = await adjustStockAction(product.id, delta, movementType);
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === product.id
              ? {
                  ...p,
                  stockQty: calculateStockAfterMovement(p.stockQty, delta),
                }
              : p,
          ),
        );
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            Inventory Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Track supplements, gear, POS sales, and low-stock alerts
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Add Product
        </Button>
      </div>

      {lowStockCount > 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            {lowStockCount} product{lowStockCount > 1 ? "s are" : " is"} at or
            below low-stock threshold.
          </span>
        </div>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          title="No products in inventory"
          description="Add supplements, merchandise, or gear to track stock levels."
          actionLabel="Add Product"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <>
          {/* Mobile Product Cards (< lg) */}
          <div className="space-y-3 lg:hidden">
            {products.map((p) => {
              const low = isLowStock(p.stockQty, p.lowStockThreshold);
              return (
                <Card key={p.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary">
                        <Package className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-foreground">
                          {p.name}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {p.sku} • {p.category}
                        </p>
                      </div>
                    </div>
                    <Badge variant={low ? "warning" : "success"} className="shrink-0">
                      {p.stockQty} left
                    </Badge>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
                    <span className="text-base font-bold tabular-nums">
                      {formatCurrency(p.sellingPrice, currency)}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isPending || p.stockQty === 0}
                        onClick={() => onAdjust(p, -1, "sale")}
                        className="gap-1"
                      >
                        <Minus className="h-3.5 w-3.5" />
                        Sale
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => onAdjust(p, 5, "restock")}
                        className="gap-1"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        +5
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Data Table (>= lg) */}
          <Card className="hidden overflow-hidden lg:block">
            <DataTable>
              <DataTableHead>
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Quick POS / Restock</th>
                </tr>
              </DataTableHead>
              <DataTableBody>
                {products.map((p) => {
                  const low = isLowStock(p.stockQty, p.lowStockThreshold);
                  return (
                    <DataTableRow key={p.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-tint text-primary">
                            <Package className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="font-semibold">{p.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {p.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">{p.category}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums">
                        {formatCurrency(p.sellingPrice, currency)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={low ? "warning" : "success"}>
                          {p.stockQty} units{low ? " (Low)" : ""}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending || p.stockQty === 0}
                            onClick={() => onAdjust(p, -1, "sale")}
                            className="gap-1 text-xs"
                          >
                            <Minus className="h-3 w-3" />
                            Sale
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isPending}
                            onClick={() => onAdjust(p, 5, "restock")}
                            className="gap-1 text-xs"
                          >
                            <Plus className="h-3 w-3" />
                            +5
                          </Button>
                        </div>
                      </td>
                    </DataTableRow>
                  );
                })}
              </DataTableBody>
            </DataTable>
          </Card>
        </>
      )}

      {/* Add Inventory Dialog */}
      <Dialog
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Add Inventory Item"
        description="Add a supplement, gear, or beverage SKU"
      >
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">SKU</Label>
              <Input
                id="prod-sku"
                placeholder="SUP-WHEY-1KG"
                {...register("sku")}
              />
              {errors.sku ? (
                <p className="text-xs text-red-600">{errors.sku.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-name">Product Name</Label>
              <Input
                id="prod-name"
                placeholder="Whey Isolate 1kg"
                {...register("name")}
              />
              {errors.name ? (
                <p className="text-xs text-red-600">{errors.name.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-cat">Category</Label>
              <Input id="prod-cat" {...register("category")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-price">Selling Price ({currency})</Label>
              <Input
                id="prod-price"
                type="number"
                {...register("sellingPrice", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-qty">Initial Stock</Label>
              <Input
                id="prod-qty"
                type="number"
                {...register("stockQty", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-thresh">Low Stock Alert At</Label>
              <Input
                id="prod-thresh"
                type="number"
                {...register("lowStockThreshold", { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save Product"}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
