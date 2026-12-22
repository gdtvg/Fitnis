import test from "node:test";
import assert from "node:assert/strict";
import {
  isLeapYear,
  getDaysInYear,
  getYearDateKeys,
  calculateWorkoutVolumeKg,
  calculateStreakDays,
  calculateWorkoutXp,
  convertWeight,
  estimate1RM,
  adaptExerciseForEnvironment,
  generateWeeklyPlan,
  calculateOnboardingTargets,
  sanitizeGeneratedPlan,
} from "./fitness-math";
import { EXERCISE_LIBRARY } from "../data/exercises";

test("leap year calculations handle 2024, 2026, and 2000 correctly", () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(getDaysInYear(2024), 366);
  assert.equal(getYearDateKeys(2024).length, 366);

  assert.equal(isLeapYear(2026), false);
  assert.equal(getDaysInYear(2026), 365);
  assert.equal(getYearDateKeys(2026).length, 365);

  assert.equal(getYearDateKeys(2024)[0], "2024-01-01");
  assert.equal(getYearDateKeys(2024)[365], "2024-12-31");
});

test("workout volume skips bodyweight and timed sets", () => {
  const vol = calculateWorkoutVolumeKg([
    {
      exerciseId: "goblet-squat",
      name: "Goblet Squat",
      sets: [
        { id: "1", reps: 10, weightKg: 20, done: true },
        { id: "2", reps: 10, weightKg: 20, done: false },
      ],
    },
    {
      exerciseId: "pushup",
      name: "Liegestütze",
      isBodyweight: true,
      sets: [{ id: "3", reps: 12, weightKg: 0, done: true }],
    },
    {
      exerciseId: "plank",
      name: "Unterarmstütz",
      isTimed: true,
      sets: [{ id: "4", reps: 1, weightKg: 0, durationSec: 45, done: true }],
    },
  ]);
  assert.equal(vol, 200);
});

test("streak preserves planned rest days without punishing recovery", () => {
  const streak = calculateStreakDays(
    ["2026-05-01", "2026-05-03", "2026-05-04"],
    ["2026-05-02"],
    "2026-05-04"
  );
  assert.equal(streak, 4);

  const emptyStreak = calculateStreakDays([], ["2026-05-04"], "2026-05-04");
  assert.equal(emptyStreak, 0);
});

test("XP calculation is transparent and capped against extreme volume", () => {
  const normal = calculateWorkoutXp({ totalSets: 10, durationSeconds: 2400 });
  assert.equal(normal.total, 90);

  const extreme = calculateWorkoutXp({ totalSets: 200, durationSeconds: 18000 });
  assert.equal(extreme.total, 100);
});

test("weight conversion and conservative 1RM estimate", () => {
  assert.equal(convertWeight(100, "lb"), 220.5);
  assert.equal(convertWeight(100, "kg"), 100);
  assert.equal(estimate1RM(60, 10), 80);
  assert.equal(estimate1RM(60, 20), null);
});

test("environment adaptation swaps equipment-dependent exercises cleanly", () => {
  const dbRow = EXERCISE_LIBRARY.find((e) => e.id === "dumbbell-row")!;
  const swapped = adaptExerciseForEnvironment(dbRow, ["bodyweight", "table_sturdy"], EXERCISE_LIBRARY);
  assert.notEqual(swapped.id, dbRow.id);
  assert.equal(swapped.pattern, "Pull");
});

test("weekly plan generator creates compatible bodyweight plan", () => {
  const plan = generateWeeklyPlan(
    {
      name: "Zuhause Basis",
      environment: {
        id: "env-home",
        name: "Zuhause",
        preset: "home_bodyweight",
        equipment: ["bodyweight", "floor_mat"],
        durationMinutes: 35,
        daysPerWeek: 3,
        goal: "Gesundheit",
      },
      goal: "Gesundheit",
      experience: "Einsteiger",
      daysPerWeek: 3,
    },
    EXERCISE_LIBRARY
  );
  assert.equal(plan.days.length, 7);
  const workoutDays = plan.days.filter((d) => !d.isRestDay);
  assert.equal(workoutDays.length, 3);
  assert.ok(workoutDays.every((d) => d.exercises.length >= 3));
});

test("calculateOnboardingTargets computes Mifflin-St Jeor and safe bounds", () => {
  const male = calculateOnboardingTargets({
    age: 25,
    weightKg: 80,
    heightCm: 180,
    sex: "male",
    fitnessGoal: "muscle_gain",
    daysPerWeek: 4,
  });
  assert.equal(male.bmrKcal, 1805);
  assert.equal(male.maintenanceKcal, 2700);
  assert.equal(male.proteinGoalGrams, 130);
  assert.equal(male.annualWorkoutGoal, 192);

  const female = calculateOnboardingTargets({
    age: 28,
    weightKg: 62,
    heightCm: 168,
    sex: "female",
    fitnessGoal: "fat_loss_maintain",
    daysPerWeek: 3,
  });
  assert.equal(female.bmrKcal, 1369);
  assert.ok(female.maintenanceKcal && female.maintenanceKcal > 1900);

  const minimal = calculateOnboardingTargets({
    fitnessGoal: "health_endurance",
    daysPerWeek: 2,
  });
  assert.equal(minimal.bmrKcal, undefined);
  assert.equal(minimal.maintenanceKcal, undefined);
  assert.ok(minimal.proteinGoalGrams >= 50 && minimal.hydrationGoalMl >= 1500);
});

test("sanitizeGeneratedPlan strips hallucinated IDs, duplicates, and clamps values", () => {
  const env = {
    id: "env-home",
    name: "Zuhause",
    preset: "home_bodyweight" as const,
    equipment: ["bodyweight" as const, "floor_mat" as const],
    durationMinutes: 35,
    daysPerWeek: 3,
    goal: "Muskelaufbau",
  };

  const validExId = EXERCISE_LIBRARY[0].id;
  const plan = sanitizeGeneratedPlan(
    {
      name: "KI Testplan",
      rationale: "Kurz getestet.",
      days: [
        {
          dayIndex: 0,
          isRestDay: false,
          focus: "Ganzkörper",
          estimatedMinutes: 999,
          exercises: [
            { exerciseId: "hallucinated-fake-exercise", sets: 4, reps: "10", restSec: 60, rir: "2 RIR", progressionRule: "Steigern" },
            { exerciseId: validExId, sets: 12, reps: "8-12", restSec: 5, rir: "2 RIR", progressionRule: "Steigern" },
            { exerciseId: validExId, sets: 3, reps: "10", restSec: 60, rir: "2 RIR", progressionRule: "Doppelt" },
          ],
        },
        {
          dayIndex: 1,
          isRestDay: true,
          focus: "Pause",
          estimatedMinutes: 0,
          exercises: [],
        },
      ],
    },
    EXERCISE_LIBRARY,
    env,
    { goalLabel: "Muskelaufbau", experience: "Einsteiger", daysPerWeek: 3 }
  );

  assert.ok(plan);
  assert.equal(plan.days.length, 7);
  assert.equal(plan.days[0].isRestDay, false);
  assert.equal(plan.days[0].estimatedMinutes, 180);
  assert.equal(plan.days[0].exercises.length, 1);
  assert.equal(plan.days[0].exercises[0].exerciseId, validExId);
  assert.equal(plan.days[0].exercises[0].sets, 6);
  assert.equal(plan.days[0].exercises[0].restSec, 20);
  assert.equal(plan.days[1].isRestDay, true);

  assert.equal(sanitizeGeneratedPlan({ days: [] }, EXERCISE_LIBRARY, env, { goalLabel: "X", experience: "Einsteiger", daysPerWeek: 3 }), null);
  assert.equal(sanitizeGeneratedPlan(null, EXERCISE_LIBRARY, env, { goalLabel: "X", experience: "Einsteiger", daysPerWeek: 3 }), null);
});
