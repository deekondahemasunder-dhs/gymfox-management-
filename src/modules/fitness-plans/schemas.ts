import { z } from "zod";

export const createWorkoutPlanSchema = z.object({
  title: z.string().trim().min(2, "Plan title is required").max(80),
  goal: z.string().trim().min(2, "Goal is required").max(60),
  difficulty: z.enum(["Beginner", "Intermediate", "Advanced"]),
  focusSplit: z.string().trim().min(2, "Focus split is required").max(100),
});

export const createDietPlanSchema = z.object({
  title: z.string().trim().min(2, "Plan title is required").max(80),
  caloriesTarget: z.number().int().min(800).max(8000),
  proteinGrams: z.number().int().min(20).max(500),
  carbsGrams: z.number().int().min(20).max(800),
  fatsGrams: z.number().int().min(10).max(300),
});

export const progressLogSchema = z.object({
  weightKg: z.number().min(20).max(350),
  bodyFatPct: z.number().min(3).max(65).optional(),
  notes: z.string().trim().max(240).optional(),
});

export type CreateWorkoutPlanInput = z.infer<typeof createWorkoutPlanSchema>;
export type CreateDietPlanInput = z.infer<typeof createDietPlanSchema>;
export type ProgressLogInput = z.infer<typeof progressLogSchema>;

export interface WorkoutPlanRecord {
  id: string;
  title: string;
  goal: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  focusSplit: string;
  exercisesCount: number;
}

export interface DietPlanRecord {
  id: string;
  title: string;
  caloriesTarget: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
}
