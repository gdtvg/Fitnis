import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EXERCISE_LIBRARY } from "../data/exercises.ts";
import { SUB_MUSCLE_GROUPS } from "../data/muscle-groups.ts";
import { STUDY_BY_ID } from "../data/scientific-studies.ts";
import { getExerciseMediaMeta } from "../data/exercise-media.ts";
import {
  getCatalogExercises,
  queryExercisesForRAG,
  setExerciseDataSource,
} from "./exercise-catalog.ts";
import {
  buildWorkoutAnalysisMetrics,
  evaluateIntelligentProgression,
  getRankingForSubMuscleAndEnv,
  isMinorAge,
} from "./hypertrophy-engine.ts";
import type { WorkoutLog } from "../types/fitness.ts";

describe("Scientific Hypertrophy Engine", () => {
  it("contains zero fabricated study IDs and complete 9-point exercise metadata", () => {
    const seenIds = new Set<string>();
    assert.ok(EXERCISE_LIBRARY.length >= 35);

    for (const ex of EXERCISE_LIBRARY) {
      assert.ok(!seenIds.has(ex.id), `Duplicate exercise id: ${ex.id}`);
      seenIds.add(ex.id);
      assert.ok(ex.startingPosition.trim().length > 10, `Missing startingPosition: ${ex.id}`);
      assert.ok(ex.steps.length >= 2, `Missing steps: ${ex.id}`);
      assert.ok(ex.breathing.trim().length > 5, `Missing breathing: ${ex.id}`);
      assert.ok(ex.rom.trim().length > 5, `Missing rom: ${ex.id}`);
      assert.ok(ex.commonMistakes.length >= 2, `Missing commonMistakes: ${ex.id}`);
      assert.ok(ex.safetyNote.trim().length > 5, `Missing safetyNote: ${ex.id}`);
      assert.ok(ex.regression.trim().length > 5, `Missing regression: ${ex.id}`);
      assert.ok(ex.progression.trim().length > 5, `Missing progression: ${ex.id}`);
      assert.ok(ex.subMuscles.length >= 1, `Missing subMuscles: ${ex.id}`);

      for (const sid of ex.studyIds) {
        assert.ok(STUDY_BY_ID.has(sid), `Unknown studyId ${sid} on ${ex.id}`);
      }

      const media = getExerciseMediaMeta(ex.id);
      assert.ok(media, `Missing media meta for ${ex.id}`);
      assert.ok(!media.setoReferenceUrl, `Unexpected outbound seto redirect on ${ex.id}`);
      if (media.videoUrl) {
        assert.ok(
          media.videoUrl.startsWith("https://wger.de/media/exercise-video/") ||
            media.videoUrl.startsWith("https://upload.wikimedia.org/wikipedia/commons/"),
          `Unexpected videoUrl on ${ex.id}: ${media.videoUrl}`
        );
      }
    }
  });

  it("covers all 20 sub-muscle groups across 6 anatomical areas", () => {
    assert.equal(SUB_MUSCLE_GROUPS.length, 20);
  });

  it("ranks up to 5 exercises and naturally returns fewer than 5 without padding", () => {
    const chestMachines = getRankingForSubMuscleAndEnv("chest_overall", "A_gym_machines");
    assert.ok(chestMachines.length >= 2 && chestMachines.length <= 5);
    assert.equal(chestMachines[0].rank, 1);

    // Forearms in bodyweight environment has 0 or <5 distinct options -> never padded to 5
    const forearmsBw = getRankingForSubMuscleAndEnv("arms_forearms", "E_bodyweight");
    assert.ok(forearmsBw.length < 5);

    const unique = new Set(chestMachines.map((r) => r.exerciseId));
    assert.equal(unique.size, chestMachines.length);
  });

  it("filters out knee-stressing exercises cleanly during RAG query when knee restrictions exist", () => {
    const candidates = queryExercisesForRAG({
      availableEquipment: ["machines", "barbell", "dumbbells", "cables"],
      restrictions: "Knieschmerzen bei starker Kniebeugung",
    });
    assert.ok(!candidates.some((c) => c.id === "barbell-squat" || c.id === "leg-extension"));
    assert.ok(candidates.some((c) => c.id === "barbell-hip-thrust" || c.id === "seated-leg-curl"));
  });

  it("supports swapping the underlying ExerciseDataSource cleanly", () => {
    const original = getCatalogExercises();
    const subset = original.slice(0, 3);
    setExerciseDataSource({
      sourceName: "Custom Test Source",
      getAll: () => subset,
      getById: (id) => subset.find((s) => s.id === id),
    });
    assert.equal(getCatalogExercises().length, 3);

    // Restore original curated source
    setExerciseDataSource({
      sourceName: "FORM Kuratierte Evidenz-Datenbank (mit Seto-Referenzlinks)",
      getAll: () => original,
      getById: (id) => original.find((s) => s.id === id),
    });
    assert.equal(getCatalogExercises().length, original.length);
  });

  it("detects intelligent progression states (weight up, too easy, stagnation, deload)", () => {
    const makeWorkout = (
      id: string,
      dateKey: string,
      weightKg: number,
      reps: number,
      rir: number,
      rpe = 7.5
    ): WorkoutLog => ({
      id,
      title: "Oberkörper",
      dateKey,
      durationSeconds: 2400,
      totalSets: 3,
      totalVolumeKg: weightKg * reps * 3,
      rpe,
      status: "completed",
      createdAt: `${dateKey}T12:00:00.000Z`,
      exercises: [
        {
          exerciseId: "dumbbell-bench-press",
          name: "Kurzhantel-Bankdrücken",
          sets: [
            { id: "s1", weightKg, reps, rir, done: true },
            { id: "s2", weightKg, reps, rir, done: true },
            { id: "s3", weightKg, reps, rir, done: true },
          ],
        },
      ],
    });

    const progWeight = evaluateIntelligentProgression("dumbbell-bench-press", [
      makeWorkout("w1", "2026-12-20", 24, 12, 2),
    ]);
    assert.equal(progWeight?.status, "increase_weight");

    const progEasy = evaluateIntelligentProgression("dumbbell-bench-press", [
      makeWorkout("w2", "2026-12-20", 20, 12, 4),
    ]);
    assert.equal(progEasy?.status, "too_easy");

    const progStagnation = evaluateIntelligentProgression("dumbbell-bench-press", [
      makeWorkout("w3", "2026-12-20", 25, 9, 1),
      makeWorkout("w2", "2026-12-16", 25, 9, 1),
      makeWorkout("w1", "2026-12-12", 25, 9, 1),
    ]);
    assert.equal(progStagnation?.status, "stagnation");

    const deloadWorkouts = Array.from({ length: 6 }, (_, i) =>
      makeWorkout(`wd-${i}`, `2026-12-${String(20 - i).padStart(2, "0")}`, 30, 8, 1, 9.5)
    );
    const progDeload = evaluateIntelligentProgression("dumbbell-bench-press", deloadWorkouts);
    assert.equal(progDeload?.status, "deload_needed");
  });

  it("computes factual workout analysis metrics and enforces minor safety guardrails", () => {
    assert.equal(isMinorAge(16), true);
    assert.equal(isMinorAge(22), false);

    const wCurr: WorkoutLog = {
      id: "w-new",
      title: "Ganzkörper",
      dateKey: "2026-12-22",
      durationSeconds: 3000,
      totalSets: 6,
      totalVolumeKg: 2200,
      status: "completed",
      createdAt: "2026-12-22T12:00:00.000Z",
      exercises: [
        {
          exerciseId: "machine-chest-press",
          name: "Brustpresse (Maschine)",
          sets: [
            { id: "1", weightKg: 60, reps: 10, rir: 2, done: true },
            { id: "2", weightKg: 60, reps: 10, rir: 2, done: true },
            { id: "3", weightKg: 60, reps: 10, rir: 2, done: true },
          ],
        },
        {
          exerciseId: "lat-pulldown",
          name: "Breiter Latzug am Kabelturm",
          sets: [
            { id: "4", weightKg: 50, reps: 10, rir: 2, done: true },
            { id: "5", weightKg: 50, reps: 10, rir: 2, done: true },
            { id: "6", weightKg: 50, reps: 10, rir: 2, done: true },
          ],
        },
      ],
    };

    const wPrev: WorkoutLog = {
      ...wCurr,
      id: "w-old",
      dateKey: "2026-12-19",
      totalVolumeKg: 2000,
      createdAt: "2026-12-19T12:00:00.000Z",
    };

    const metrics = buildWorkoutAnalysisMetrics(wCurr, [wCurr, wPrev], { age: 25, unitSystem: "kg" });
    assert.equal(metrics.completedSets, 6);
    assert.equal(metrics.volumeDeltaPct, 10);
    assert.equal(metrics.muscleDistribution.length, 2);
    assert.equal(metrics.recoveryHoursSinceLast, 72);
  });

  it("produces finite, bounded live biomechanical poses and German tempo cues across all exercises", async () => {
    const {
      computeCycleState,
      computeSkeletonPose,
      resolveEquipmentProp,
      resolveMuscleHighlightZone,
    } = await import("./live-player-kinematics.ts");

    for (const ex of EXERCISE_LIBRARY) {
      const media = getExerciseMediaMeta(ex.id);
      if (!media) throw new Error(`Missing media meta for ${ex.id}`);
      assert.ok(media.tempo.eccentricSec > 0);
      assert.ok(media.tempo.concentricSec > 0);

      const prop = resolveEquipmentProp(ex.equipment, ex.animationKind);
      const zone = resolveMuscleHighlightZone(ex.primaryMuscle, ex.subMuscles, ex.animationKind);
      assert.ok(zone.length > 0);

      const p0 = computeCycleState(0.15, ex.animationKind, media.tempo);
      const p1 = computeCycleState(0.65, ex.animationKind, media.tempo);
      assert.ok(p0.phaseLabelDe.length > 3);
      assert.ok(p1.breathingCueDe.length > 3);

      const pose0 = computeSkeletonPose(ex.animationKind, p0.effort, prop);
      const pose1 = computeSkeletonPose(ex.animationKind, p1.effort, prop);
      for (const pt of [pose0.head, pose0.shoulderL, pose0.wristL, pose0.pelvis, pose0.ankleL, pose1.head, pose1.wristL]) {
        assert.ok(Number.isFinite(pt.x) && pt.x >= 0 && pt.x <= 480);
        assert.ok(Number.isFinite(pt.y) && pt.y >= 0 && pt.y <= 270);
      }
    }
  });
});
