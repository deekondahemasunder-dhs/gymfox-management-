"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Award, Dumbbell, Plus, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTrainerAction } from "@/modules/trainers/actions";
import {
  calculateTrainerPayout,
  createTrainerSchema,
  type CreateTrainerInput,
  type TrainerRecord,
} from "@/modules/trainers/schemas";

export function TrainersManager({
  initialTrainers,
}: {
  initialTrainers: TrainerRecord[];
}) {
  const [trainers, setTrainers] = useState<TrainerRecord[]>(initialTrainers);
  const [showForm, setShowForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTrainerInput>({
    resolver: zodResolver(createTrainerSchema),
    defaultValues: {
      fullName: "",
      phone: "",
      email: "",
      specializations: "Strength, Hypertrophy",
      commissionRate: 25,
    },
  });

  const onCreate = (values: CreateTrainerInput) => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createTrainerAction(values);
      if (!res.ok) {
        setErrorMsg(res.message ?? "Could not add trainer.");
        return;
      }
      setTrainers((prev) => [
        {
          id: `tr-${Date.now()}`,
          fullName: values.fullName,
          phone: values.phone,
          specializations: values.specializations
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          commissionRate: values.commissionRate,
          activeMembers: 0,
          completedSessions: 0,
          status: "active",
        },
        ...prev,
      ]);
      reset();
      setShowForm(false);
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Trainers</h1>
          <p className="text-sm text-muted-foreground">
            Manage coaches, specializations, member assignments, and PT payouts
          </p>
        </div>
        <Button onClick={() => setShowForm((s) => !s)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          {showForm ? "Close Form" : "Add Trainer"}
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
            <CardTitle>Add Personal Trainer</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onCreate)}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              noValidate
            >
              <div className="space-y-1.5">
                <Label htmlFor="tr-name">Full Name</Label>
                <Input
                  id="tr-name"
                  placeholder="Arjun Verma"
                  {...register("fullName")}
                />
                {errors.fullName ? (
                  <p className="text-xs text-red-600">{errors.fullName.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tr-phone">Phone</Label>
                <Input
                  id="tr-phone"
                  type="tel"
                  placeholder="+91 98450 99887"
                  {...register("phone")}
                />
                {errors.phone ? (
                  <p className="text-xs text-red-600">{errors.phone.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tr-specs">Specializations (comma separated)</Label>
                <Input id="tr-specs" {...register("specializations")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tr-comm">Commission Rate (%)</Label>
                <Input
                  id="tr-comm"
                  type="number"
                  {...register("commissionRate", { valueAsNumber: true })}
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
                  {isPending ? "Saving..." : "Save Trainer"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {trainers.length === 0 ? (
        <EmptyState
          title="No trainers added yet"
          description="Add your gym's personal trainers to assign clients and track PT sessions."
          actionLabel="Add Trainer"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {trainers.map((tr) => (
            <Card key={tr.id}>
              <CardHeader className="flex flex-row items-start justify-between space-y-0">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-tint font-bold text-primary">
                    {tr.fullName.slice(0, 1)}
                  </span>
                  <div>
                    <CardTitle className="text-base">{tr.fullName}</CardTitle>
                    <p className="text-xs text-muted-foreground">{tr.phone}</p>
                  </div>
                </div>
                <Badge variant={tr.status === "active" ? "success" : "neutral"}>
                  {tr.status}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {tr.specializations.map((spec) => (
                    <Badge key={spec} variant="info">
                      {spec}
                    </Badge>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-surface-muted p-3 text-center text-xs">
                  <div>
                    <p className="text-muted-foreground">Clients</p>
                    <p className="mt-0.5 flex items-center justify-center gap-1 font-bold tabular-nums">
                      <Users className="h-3.5 w-3.5 text-primary" />
                      {tr.activeMembers}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Sessions</p>
                    <p className="mt-0.5 flex items-center justify-center gap-1 font-bold tabular-nums">
                      <Dumbbell className="h-3.5 w-3.5 text-blue-600" />
                      {tr.completedSessions}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">PT Share</p>
                    <p className="mt-0.5 flex items-center justify-center gap-1 font-bold tabular-nums">
                      <Award className="h-3.5 w-3.5 text-emerald-600" />
                      {tr.commissionRate}%
                    </p>
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  Sample ₹1,000 PT session payout:{" "}
                  <strong className="text-foreground">
                    ₹{calculateTrainerPayout(1000, tr.commissionRate)}
                  </strong>
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
