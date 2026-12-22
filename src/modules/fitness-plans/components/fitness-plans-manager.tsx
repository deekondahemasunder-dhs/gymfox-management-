"use client";

import { useState, useTransition } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Apple, Dumbbell, Flame, Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createDietPlanAction,
  createWorkoutPlanAction,
} from "@/modules/fitness-plans/actions";
import {
  createDietPlanSchema,
  createWorkoutPlanSchema,
  type CreateDietPlanInput,
  type CreateWorkoutPlanInput,
  type DietPlanRecord,
  type WorkoutPlanRecord,
} from "@/modules/fitness-plans/schemas";

export function FitnessPlansManager({
  initialWorkouts,
  initialDiets,
}: {
  initialWorkouts: WorkoutPlanRecord[];
  initialDiets: DietPlanRecord[];
}) {
  const [tab, setTab] = useState<"workouts" | "diets">("workouts");
  const [workouts, setWorkouts] = useState<WorkoutPlanRecord[]>(initialWorkouts);
  const [diets, setDiets] = useState<DietPlanRecord[]>(initialDiets);
  const [showForm, setShowForm] = useState(false);
  const [isPending, startTransition] = useTransition();

  const workoutForm = useForm<CreateWorkoutPlanInput>({
    resolver: zodResolver(createWorkoutPlanSchema),
    defaultValues: {
      title: "",
      goal: "Hypertrophy",
      difficulty: "Intermediate",
      focusSplit: "Chest & Triceps",
    },
  });

  const dietForm = useForm<CreateDietPlanInput>({
    resolver: zodResolver(createDietPlanSchema),
    defaultValues: {
      title: "",
      caloriesTarget: 2200,
      proteinGrams: 160,
      carbsGrams: 220,
      fatsGrams: 65,
    },
  });

  const onCreateWorkout = (values: CreateWorkoutPlanInput) => {
    startTransition(async () => {
      const res = await createWorkoutPlanAction(values);
      if (res.ok) {
        setWorkouts((prev) => [
          {
            id: `wp-${Date.now()}`,
            title: values.title,
            goal: values.goal,
            difficulty: values.difficulty,
            focusSplit: values.focusSplit,
            exercisesCount: 6,
          },
          ...prev,
        ]);
        workoutForm.reset();
        setShowForm(false);
      }
    });
  };

  const onCreateDiet = (values: CreateDietPlanInput) => {
    startTransition(async () => {
      const res = await createDietPlanAction(values);
      if (res.ok) {
        setDiets((prev) => [
          {
            id: `dp-${Date.now()}`,
            title: values.title,
            caloriesTarget: values.caloriesTarget,
            proteinGrams: values.proteinGrams,
            carbsGrams: values.carbsGrams,
            fatsGrams: values.fatsGrams,
          },
          ...prev,
        ]);
        dietForm.reset();
        setShowForm(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Workouts & Diet Plans
          </h1>
          <p className="text-sm text-muted-foreground">
            Build reusable training splits and macro-targeted nutrition templates
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          {tab === "workouts" ? "New Workout Plan" : "New Diet Plan"}
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setTab("workouts");
            setShowForm(false);
          }}
          className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "workouts"
              ? "bg-secondary text-white"
              : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          <Dumbbell className="h-4 w-4" />
          Workout Plans ({workouts.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("diets");
            setShowForm(false);
          }}
          className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${
            tab === "diets"
              ? "bg-secondary text-white"
              : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          <Apple className="h-4 w-4" />
          Diet Plans ({diets.length})
        </button>
      </div>

      <Dialog
        open={showForm}
        onClose={() => setShowForm(false)}
        title={
          tab === "workouts" ? "Create Workout Template" : "Create Diet Template"
        }
        description={
          tab === "workouts"
            ? "Define a reusable training split for your members."
            : "Set daily calorie and macro targets."
        }
      >
        {tab === "workouts" ? (
          <form
            onSubmit={workoutForm.handleSubmit(onCreateWorkout)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            noValidate
          >
            <div className="space-y-1.5">
              <Label htmlFor="wp-title">Plan Title</Label>
              <Input
                id="wp-title"
                placeholder="Push Pull Legs — 6 Day"
                {...workoutForm.register("title")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wp-goal">Goal</Label>
              <Input id="wp-goal" {...workoutForm.register("goal")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wp-diff">Difficulty</Label>
              <select
                id="wp-diff"
                className="flex h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                {...workoutForm.register("difficulty")}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wp-split">Primary Focus</Label>
              <Input id="wp-split" {...workoutForm.register("focusSplit")} />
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
                Save Workout Plan
              </Button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={dietForm.handleSubmit(onCreateDiet)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            noValidate
          >
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="dp-title">Diet Plan Title</Label>
              <Input
                id="dp-title"
                placeholder="Lean Recomp 2200 kcal"
                {...dietForm.register("title")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dp-cal">Calories (kcal)</Label>
              <Input
                id="dp-cal"
                type="number"
                {...dietForm.register("caloriesTarget", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dp-pro">Protein (g)</Label>
              <Input
                id="dp-pro"
                type="number"
                {...dietForm.register("proteinGrams", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dp-carbs">Carbs (g)</Label>
              <Input
                id="dp-carbs"
                type="number"
                {...dietForm.register("carbsGrams", { valueAsNumber: true })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dp-fats">Fats (g)</Label>
              <Input
                id="dp-fats"
                type="number"
                {...dietForm.register("fatsGrams", { valueAsNumber: true })}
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
                Save Diet Plan
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      {tab === "workouts" ? (
        workouts.length === 0 ? (
          <EmptyState
            title="No workout plans yet"
            description="Create a workout template to assign to members."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {workouts.map((wp) => (
              <Card key={wp.id}>
                <CardHeader className="flex flex-row items-start justify-between space-y-0">
                  <div>
                    <CardTitle className="text-base">{wp.title}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {wp.focusSplit}
                    </p>
                  </div>
                  <Badge variant="default">{wp.difficulty}</Badge>
                </CardHeader>
                <CardContent className="flex items-center justify-between border-t border-border pt-3 text-xs text-slate-600">
                  <span>Goal: {wp.goal}</span>
                  <span className="font-semibold">
                    {wp.exercisesCount} exercises
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      ) : diets.length === 0 ? (
        <EmptyState
          title="No diet plans yet"
          description="Create a nutrition template with calorie & macro targets."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {diets.map((dp) => (
            <Card key={dp.id}>
              <CardHeader className="flex flex-row items-start justify-between space-y-0">
                <CardTitle className="text-base">{dp.title}</CardTitle>
                <Badge variant="warning" className="shrink-0 gap-1 whitespace-nowrap">
                  <Flame className="h-3 w-3" />
                  {dp.caloriesTarget} kcal
                </Badge>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center text-xs">
                <div>
                  <p className="text-muted-foreground">Protein</p>
                  <p className="font-bold tabular-nums">{dp.proteinGrams}g</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Carbs</p>
                  <p className="font-bold tabular-nums">{dp.carbsGrams}g</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Fats</p>
                  <p className="font-bold tabular-nums">{dp.fatsGrams}g</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
