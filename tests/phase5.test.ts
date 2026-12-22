import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createDietPlanSchema,
  createWorkoutPlanSchema,
  progressLogSchema,
} from "../src/modules/fitness-plans/schemas.ts";
import {
  calculateTrainerPayout,
  createTrainerSchema,
} from "../src/modules/trainers/schemas.ts";

describe("Trainers & Commissions", () => {
  it("calculates trainer PT payouts accurately", () => {
    assert.equal(calculateTrainerPayout(1000, 30), 300);
    assert.equal(calculateTrainerPayout(1500, 120), 1500);
    assert.equal(calculateTrainerPayout(-200, 25), 0);
  });

  it("validates trainer creation payload", () => {
    const res = createTrainerSchema.safeParse({
      fullName: "Arjun Verma",
      phone: "+91 98450 22110",
      specializations: "Strength, Hypertrophy",
      commissionRate: 30,
    });
    assert.equal(res.success, true);
  });
});

describe("Workout, Diet & Progress Schemas", () => {
  it("validates workout and diet plan creation", () => {
    const wp = createWorkoutPlanSchema.safeParse({
      title: "Chest & Triceps",
      goal: "Hypertrophy",
      difficulty: "Intermediate",
      focusSplit: "Upper Push",
    });
    assert.equal(wp.success, true);

    const dp = createDietPlanSchema.safeParse({
      title: "Lean Muscle 2400",
      caloriesTarget: 2400,
      proteinGrams: 170,
      carbsGrams: 260,
      fatsGrams: 70,
    });
    assert.equal(dp.success, true);
  });

  it("validates member progress log bounds", () => {
    assert.equal(
      progressLogSchema.safeParse({ weightKg: 74.2, bodyFatPct: 16.5 }).success,
      true,
    );
    assert.equal(
      progressLogSchema.safeParse({ weightKg: 5, bodyFatPct: 16.5 }).success,
      false,
    );
  });
});
