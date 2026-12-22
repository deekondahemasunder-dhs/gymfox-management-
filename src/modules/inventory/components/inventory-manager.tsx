"use client";

import { useMemo, useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Minus, Package, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Inventory Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Track supplements, gear, POS sales, and low-stock alerts
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "Add Product"}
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

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Inventory Item</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreate)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              noValidate
            >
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
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="submit" disabled={isPending}>
                  Save Product
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          title="No products in inventory"
          description="Add supplements, merchandise, or gear to track stock levels."
          actionLabel="Add Product"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-right">Quick POS / Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p) => {
                  const low = isLowStock(p.stockQty, p.lowStockThreshold);
                  return (
                    <tr key={p.id} className="hover:bg-surface-muted/60">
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
                            className="h-8 gap-1 px-2.5 text-xs"
                          >
                            <Minus className="h-3 w-3" />
                            Sale
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isPending}
                            onClick={() => onAdjust(p, 5, "restock")}
                            className="h-8 gap-1 px-2.5 text-xs"
                          >
                            <Plus className="h-3 w-3" />
                            +5
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
