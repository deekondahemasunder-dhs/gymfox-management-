import { notFound } from "next/navigation";
import { isPreviewMode } from "@/lib/auth/session";
import { FitnessPlansManager } from "@/modules/fitness-plans/components/fitness-plans-manager";
import type {
  DietPlanRecord,
  WorkoutPlanRecord,
} from "@/modules/fitness-plans/schemas";

const PREVIEW_WORKOUTS: WorkoutPlanRecord[] = [
  {
    id: "wp-1",
    title: "Chest & Triceps Hypertrophy",
    goal: "Muscle Gain",
    difficulty: "Intermediate",
    focusSplit: "Upper Push",
    exercisesCount: 6,
  },
  {
    id: "wp-2",
    title: "Full Body Fat Loss Circuit",
    goal: "Fat Loss",
    difficulty: "Beginner",
    focusSplit: "Full Body + Conditioning",
    exercisesCount: 8,
  },
  {
    id: "wp-3",
    title: "Powerlifting 5x5 Strength",
    goal: "Strength",
    difficulty: "Advanced",
    focusSplit: "Squat / Bench / Deadlift",
    exercisesCount: 5,
  },
];

const PREVIEW_DIETS: DietPlanRecord[] = [
  {
    id: "dp-1",
    title: "Lean Muscle 2,400 kcal",
    caloriesTarget: 2400,
    proteinGrams: 170,
    carbsGrams: 260,
    fatsGrams: 70,
  },
  {
    id: "dp-2",
    title: "High-Protein Fat Loss 1,800 kcal",
    caloriesTarget: 1800,
    proteinGrams: 155,
    carbsGrams: 150,
    fatsGrams: 55,
  },
];

export default function WorkoutsPage() {
  if (!isPreviewMode()) notFound();
  return (
    <FitnessPlansManager
      initialWorkouts={PREVIEW_WORKOUTS}
      initialDiets={PREVIEW_DIETS}
    />
  );
}
