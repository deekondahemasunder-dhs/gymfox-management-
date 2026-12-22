"use client";

import { useState } from "react";
import { Apple, CheckCircle2, Circle, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const EXERCISES = [
  { id: "e1", name: "Barbell Bench Press", sets: "4 x 8–10 reps" },
  { id: "e2", name: "Incline Dumbbell Press", sets: "3 x 10–12 reps" },
  { id: "e3", name: "Cable Chest Fly", sets: "3 x 12–15 reps" },
  { id: "e4", name: "Overhead Tricep Extension", sets: "3 x 12 reps" },
  { id: "e5", name: "Rope Tricep Pushdown", sets: "3 x 12–15 reps" },
] as const;

const MEALS = [
  { slot: "Breakfast", items: "Oats, Whey Scoop, Almonds", kcal: 480 },
  { slot: "Lunch", items: "Grilled Chicken, Brown Rice, Salad", kcal: 680 },
  { slot: "Pre-Workout", items: "Banana + Black Coffee", kcal: 140 },
  { slot: "Dinner", items: "Paneer / Fish, Stir-Fry Veggies", kcal: 560 },
] as const;

export default function MemberWorkoutsPage() {
  const [completed, setCompleted] = useState<string[]>(["e1"]);

  const toggleExercise = (id: string) => {
    setCompleted((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">
          Chest &amp; Triceps
        </h1>
        <p className="text-xs text-muted-foreground">
          {completed.length} of {EXERCISES.length} exercises completed today
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Today&apos;s Checklist</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {EXERCISES.map((ex) => {
            const done = completed.includes(ex.id);
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => toggleExercise(ex.id)}
                className="flex min-h-11 w-full cursor-pointer items-center justify-between py-3 text-left first:pt-0 last:pb-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="flex items-center gap-3">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-300" />
                  )}
                  <div>
                    <p
                      className={`text-sm font-semibold ${done ? "line-through text-slate-400" : "text-foreground"}`}
                    >
                      {ex.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{ex.sets}</p>
                  </div>
                </div>
                <Badge variant={done ? "success" : "neutral"}>
                  {done ? "Done" : "Pending"}
                </Badge>
              </button>
            );
          })}
        </CardContent>
      </Card>

      <Card id="diet">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Apple className="h-4 w-4 text-emerald-600" />
            Today&apos;s Diet Plan
          </CardTitle>
          <Badge variant="warning" className="gap-1">
            <Flame className="h-3 w-3" />
            1,860 kcal
          </Badge>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {MEALS.map((meal) => (
            <div
              key={meal.slot}
              className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
            >
              <div>
                <p className="text-xs font-semibold text-primary">
                  {meal.slot}
                </p>
                <p className="text-sm text-foreground">{meal.items}</p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                {meal.kcal} kcal
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
