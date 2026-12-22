"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, MapPin, Phone, Plus, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import { createBranchAction } from "@/modules/branches/actions";
import {
  createBranchSchema,
  type BranchRecord,
  type CreateBranchInput,
} from "@/modules/branches/schemas";

export function BranchesManager({
  initialBranches,
  currency,
}: {
  initialBranches: BranchRecord[];
  currency: string;
}) {
  const [branches, setBranches] = useState<BranchRecord[]>(initialBranches);
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateBranchInput>({
    resolver: zodResolver(createBranchSchema),
    defaultValues: {
      name: "",
      code: "",
      city: "",
      address: "",
      phone: "",
    },
  });

  const onCreate = (values: CreateBranchInput) => {
    startTransition(async () => {
      const res = await createBranchAction(values);
      if (res.ok) {
        setBranches((prev) => [
          ...prev,
          {
            id: `br-${Date.now()}`,
            name: values.name,
            code: values.code.toUpperCase(),
            city: values.city,
            address: values.address,
            phone: values.phone,
            isDefault: false,
            status: "active",
            memberCount: 0,
            monthlyRevenue: 0,
          },
        ]);
        reset();
        setShowForm(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Multi-Branch Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage physical studio locations, branch codes, and scoped performance
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Add Branch
        </Button>
      </div>

      <Dialog
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Open New Branch"
        description="Add a physical studio location with its branch code and contact info."
      >
        <form
          onSubmit={handleSubmit(onCreate)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="br-name">Branch Name</Label>
            <Input
              id="br-name"
              placeholder="HSR Layout Studio"
              {...register("name")}
            />
            {errors.name ? (
              <p className="text-xs text-red-600">{errors.name.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="br-code">Branch Code</Label>
            <Input
              id="br-code"
              placeholder="BLR-HSR"
              {...register("code")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="br-city">City</Label>
            <Input id="br-city" placeholder="Bengaluru" {...register("city")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="br-phone">Phone</Label>
            <Input
              id="br-phone"
              type="tel"
              placeholder="+91 98450 33221"
              {...register("phone")}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="br-addr">Address</Label>
            <Input
              id="br-addr"
              placeholder="27th Main Road, Sector 1"
              {...register("address")}
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              Create Branch
            </Button>
          </div>
        </form>
      </Dialog>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {branches.map((br) => (
          <Card key={br.id}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-white">
                  <Building2 className="h-5 w-5 text-primary" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base">{br.name}</CardTitle>
                    {br.isDefault ? <Badge variant="default">HQ</Badge> : null}
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    {br.code}
                  </p>
                </div>
              </div>
              <Badge variant={br.status === "active" ? "success" : "neutral"}>
                {br.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <p className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {br.address}, {br.city}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {br.phone}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface-muted p-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Active Members</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold tabular-nums">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    {br.memberCount}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">This Month Revenue</p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(br.monthlyRevenue, currency)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
