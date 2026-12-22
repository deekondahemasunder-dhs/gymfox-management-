"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Plus, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import {
  createPlanAction,
  togglePlanStatusAction,
} from "@/modules/plans/actions";
import {
  membershipPlanSchema,
  type MembershipPlanInput,
  type MembershipPlanRecord,
} from "@/modules/plans/schemas";

export function PlansManager({
  initialPlans,
  currency,
}: {
  initialPlans: MembershipPlanRecord[];
  currency: string;
}) {
  const [plans, setPlans] = useState<MembershipPlanRecord[]>(initialPlans);
  const [showForm, setShowForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MembershipPlanInput>({
    resolver: zodResolver(membershipPlanSchema),
    defaultValues: {
      name: "",
      description: "",
      durationDays: 30,
      price: 1500,
      setupFee: 0,
      freezeDaysAllowed: 7,
    },
  });

  const onCreate = (values: MembershipPlanInput) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createPlanAction(values);
      if (!res.ok) {
        setErrorMsg(res.message ?? "Could not create plan.");
        return;
      }
      setPlans((prev) => [
        {
          id: `plan-${Date.now()}`,
          name: values.name,
          description: values.description || null,
          durationDays: values.durationDays,
          price: values.price,
          setupFee: values.setupFee,
          freezeDaysAllowed: values.freezeDaysAllowed,
          isActive: true,
        },
        ...prev,
      ]);
      reset();
      setShowForm(false);
    });
  };

  const onToggle = (plan: MembershipPlanRecord) => {
    const next = !plan.isActive;
    startTransition(async () => {
      const res = await togglePlanStatusAction(plan.id, next);
      if (!res.ok) {
        setErrorMsg(res.message ?? "Could not update plan.");
        return;
      }
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, isActive: next } : p)),
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Membership Plans</h1>
          <p className="text-sm text-muted-foreground">
            Configure durations, pricing, and freeze allowances
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "Create Plan"}
        </Button>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      ) : null}

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle>New Membership Plan</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreate)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="plan-name">Plan Name</Label>
                <Input
                  id="plan-name"
                  placeholder="Pro Quarterly"
                  {...register("name")}
                />
                {errors.name ? (
                  <p className="text-xs text-red-600">{errors.name.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="plan-duration">Duration (Days)</Label>
                <Input
                  id="plan-duration"
                  type="number"
                  {...register("durationDays", { valueAsNumber: true })}
                />
                {errors.durationDays ? (
                  <p className="text-xs text-red-600">
                    {errors.durationDays.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="plan-price">Price ({currency})</Label>
                <Input
                  id="plan-price"
                  type="number"
                  {...register("price", { valueAsNumber: true })}
                />
                {errors.price ? (
                  <p className="text-xs text-red-600">{errors.price.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="plan-freeze">Freeze Allowance (Days)</Label>
                <Input
                  id="plan-freeze"
                  type="number"
                  {...register("freezeDaysAllowed", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="plan-desc">Description (Optional)</Label>
                <Input
                  id="plan-desc"
                  placeholder="Includes locker access and group classes"
                  {...register("description")}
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
                  {isPending ? "Saving..." : "Save Plan"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {plans.length === 0 ? (
        <EmptyState
          title="No membership plans yet"
          description="Create your first membership plan to start enrolling members."
          actionLabel="Create Plan"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <Card key={plan.id} className="flex flex-col justify-between">
              <CardHeader className="flex flex-row items-start justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    {formatCurrency(plan.price, currency)}
                  </p>
                </div>
                <Badge variant={plan.isActive ? "success" : "neutral"}>
                  {plan.isActive ? "Active" : "Archived"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="min-h-8 text-xs text-muted-foreground">
                  {plan.description || "Standard gym floor & equipment access"}
                </p>
                <div className="space-y-1.5 border-t border-border pt-3 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    <span>{plan.durationDays} days validity</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Up to {plan.freezeDaysAllowed} freeze days</span>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={isPending}
                  onClick={() => onToggle(plan)}
                >
                  {plan.isActive ? "Archive Plan" : "Activate Plan"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
