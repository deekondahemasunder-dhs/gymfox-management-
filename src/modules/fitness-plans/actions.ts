"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext, isSupabaseConfigured } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createDietPlanSchema,
  createWorkoutPlanSchema,
  type CreateDietPlanInput,
  type CreateWorkoutPlanInput,
} from "./schemas";

export interface FitnessActionResult {
  ok: boolean;
  message?: string;
}

export async function createWorkoutPlanAction(
  input: CreateWorkoutPlanInput,
): Promise<FitnessActionResult> {
  const parsed = createWorkoutPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid workout plan",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "trainer"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("workout_plans").insert({
    gym_id: membership.gymId,
    created_by: ctx.userId,
    title: parsed.data.title,
    goal: parsed.data.goal,
    difficulty: parsed.data.difficulty,
    schedule: [{ split: parsed.data.focusSplit }],
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/workouts");
  return { ok: true };
}

export async function createDietPlanAction(
  input: CreateDietPlanInput,
): Promise<FitnessActionResult> {
  const parsed = createDietPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid diet plan",
    };
  }

  if (!isSupabaseConfigured()) {
    return { ok: true };
  }

  const ctx = await getAuthContext();
  const membership = ctx?.memberships.find((m) =>
    ["gym_owner", "branch_manager", "trainer"].includes(m.role),
  );
  if (!ctx || !membership) {
    return { ok: false, message: "Insufficient permissions." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("diet_plans").insert({
    gym_id: membership.gymId,
    created_by: ctx.userId,
    title: parsed.data.title,
    calories_target: parsed.data.caloriesTarget,
    macros: {
      protein: parsed.data.proteinGrams,
      carbs: parsed.data.carbsGrams,
      fats: parsed.data.fatsGrams,
    },
  });

  if (error) return { ok: false, message: error.message };
  revalidatePath("/workouts");
  return { ok: true };
}
