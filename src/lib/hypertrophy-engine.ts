import { EXERCISE_LIBRARY } from "../data/exercises";
import { SUB_MUSCLE_BY_ID } from "../data/muscle-groups";
import { STUDY_BY_ID, TRAINING_SCIENCE_RULES } from "../data/scientific-studies";
import type {
  ExerciseDefinition,
  ExerciseRankingEntry,
  HypertrophyEnvironmentId,
  IntelligentProgression,
  SubMuscleGroupId,
  UnitSystem,
  UserProfile,
  WorkoutDetailedMetrics,
  WorkoutLog,
} from "../types/fitness";
import { getEnvironmentCategoriesForExercise } from "./exercise-catalog";
import { estimate1RM, formatWeight } from "./fitness-math";

export function isMinorAge(age?: number): boolean {
  return typeof age === "number" && age > 0 && age < 18;
}

/**
 * Deterministic scoring heuristic strictly grounded in our catalog metadata
 * (direct evidence quality + biomechanical stability/overloadability + ROM tension).
 * Never fabricates effectiveness percentages and never elevates EMG alone as proof.
 */
function scoreExerciseForRanking(
  ex: ExerciseDefinition,
  targetSubMuscle: SubMuscleGroupId,
  envId: HypertrophyEnvironmentId
): number {
  let score = 0;

  // Primary sub-muscle match gets higher priority than secondary overlap
  const subIdx = ex.subMuscles.indexOf(targetSubMuscle);
  if (subIdx === 0) score += 35;
  else if (subIdx > 0) score += 20;
  else return -1;

  // Direct evidence level weight
  if (ex.evidence.quality === "Hoch") score += 25;
  else if (ex.evidence.quality === "Moderat") score += 14;
  else score += 6;

  if (ex.evidenceType === "Direkte Hypertrophie-Evidenz & Biomechanik") score += 12;
  else if (ex.evidenceType === "Direkte Evidenz (Moderat)") score += 6;

  // Biomechanical suitability in the requested environment
  const isCompound = ex.trainingType === "Verbundübung";
  if (isCompound) score += 6;

  const eq = new Set(ex.equipment);
  if (envId === "A_gym_machines" && (eq.has("machines") || eq.has("cables"))) score += 14;
  if (envId === "B_gym_free_weights" && (eq.has("barbell") || eq.has("bench") || eq.has("pullup_bar"))) {
    score += 13;
  }
  if (envId === "C_home_dumbbells" && eq.has("dumbbells")) score += 13;
  if (envId === "D_resistance_bands" && eq.has("resistance_bands")) score += 13;
  if (envId === "E_bodyweight" && ex.isBodyweight) score += 12;

  // Stability bonus for high stimulus-to-fatigue exercises
  if (/sehr hoch|maximal|exzellent/i.test(ex.biomechanicalProfile.stability + ex.biomechanicalProfile.stimulusToFatigue)) {
    score += 5;
  }

  return score;
}

/**
 * Returns up to 5 scientifically ranked exercises for a given sub-muscle group
 * and training environment (A–E).
 * Explicitly returns FEWER than 5 when fewer than 5 sufficiently distinct/suitable
 * exercises exist in that environment – never pads artificially.
 */
export function getRankingForSubMuscleAndEnv(
  subMuscleId: SubMuscleGroupId,
  environmentId: HypertrophyEnvironmentId,
  catalog: ExerciseDefinition[] = EXERCISE_LIBRARY
): ExerciseRankingEntry[] {
  const candidates = catalog
    .filter((ex) => {
      if (!ex.subMuscles.includes(subMuscleId)) return false;
      const envs = getEnvironmentCategoriesForExercise(ex);
      return envs.includes(environmentId);
    })
    .map((ex) => ({
      ex,
      score: scoreExerciseForRanking(ex, subMuscleId, environmentId),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name, "de"));

  const top = candidates.slice(0, 5);
  const subMeta = SUB_MUSCLE_BY_ID.get(subMuscleId);

  return top.map((item, idx) => {
    const ex = item.ex;
    const verifiedStudies = ex.studyIds.filter((id) => STUDY_BY_ID.has(id));
    const evidenceLevel: ExerciseRankingEntry["evidenceLevel"] =
      ex.evidenceType === "Direkte Hypertrophie-Evidenz & Biomechanik"
        ? "Stark"
        : ex.evidenceType === "Direkte Evidenz (Moderat)"
          ? "Moderat"
          : "Biomechanik-Fokus";

    const rationaleDe =
      ex.evidenceType === "Überwiegend biomechanische Einschätzung"
        ? `${ex.evidence.note} (Einordnung beruht primär auf biomechanischer Hebel- und Kraftkurvenanalyse für ${subMeta?.label || "diese Muskelgruppe"}.)`
        : ex.evidence.note;

    return {
      rank: idx + 1,
      exerciseId: ex.id,
      subMuscleId,
      environmentId,
      evidenceType: ex.evidenceType,
      evidenceLevel,
      rationaleDe,
      biomechanicsSummaryDe: `${ex.biomechanicalProfile.tensionRegion} · Stabilität: ${ex.biomechanicalProfile.stability} · Reiz/Ermüdung: ${ex.biomechanicalProfile.stimulusToFatigue}`,
      studyIds: verifiedStudies,
    };
  });
}

/**
 * Intelligent progression engine analyzing completed workout history for an exercise.
 * Evaluates: weight increase, rep increase, volume readiness, too-easy signal,
 * performance stagnation (>=3 flat sessions), and systemic deload needs.
 */
export function evaluateIntelligentProgression(
  exerciseId: string,
  workouts: WorkoutLog[],
  unitSystem: UnitSystem = "kg",
  catalog: ExerciseDefinition[] = EXERCISE_LIBRARY
): IntelligentProgression | null {
  const def = catalog.find((e) => e.id === exerciseId);
  const completedHistory: Array<{
    dateKey: string;
    rpe?: number;
    doneSets: Array<{ weightKg: number; reps: number; durationSec?: number; rir?: number }>;
  }> = [];

  for (const w of workouts) {
    if (w.status !== "completed") continue;
    const found = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!found) continue;
    const doneSets = found.sets.filter((s) => s.done);
    if (doneSets.length === 0) continue;
    completedHistory.push({ dateKey: w.dateKey, rpe: w.rpe, doneSets });
    if (completedHistory.length >= 5) break;
  }

  if (completedHistory.length === 0) return null;

  const latest = completedHistory[0];
  const topLatest = latest.doneSets[0];

  // Check systemic deload first over recent 14 days
  const recentCompleted = workouts.filter((w) => w.status === "completed").slice(0, 8);
  const highRpeCount = recentCompleted.filter((w) => typeof w.rpe === "number" && w.rpe >= 9).length;
  if (recentCompleted.length >= 6 && highRpeCount >= 4) {
    return {
      status: "deload_needed",
      badgeLabel: "Deload prüfen",
      headline: "Regeneration & Deload empfohlen",
      detail: `In deinen letzten ${recentCompleted.length} Einheiten lag die gefühlte Anstrengung mehrfach bei RPE 9–10. Reduziere heute das Satzvolumen um ~35–40 % für frische Anpassung.`,
    };
  }

  if (def?.isTimed) {
    return {
      status: "increase_reps",
      badgeLabel: "Zeit steigern",
      headline: "+5 Sek. Haltedauer anpeilen",
      detail: `Zuletzt ${topLatest.durationSec ?? 30} Sek. pro Satz bei ruhiger Technik gehalten.`,
    };
  }

  if (def?.isBodyweight) {
    if (topLatest.reps >= 15 && (topLatest.rir ?? 2) >= 3) {
      return {
        status: "too_easy",
        badgeLabel: "Zu leicht",
        headline: "Schwierigere Variante wählen",
        detail: `Mit ${topLatest.reps} Wdh. und ${topLatest.rir ?? 3} RIR Reserve bietet sich die Progressions-Variante an (${def.progression}).`,
      };
    }
    return {
      status: "increase_reps",
      badgeLabel: "+1 Wdh.",
      headline: "+1 saubere Wiederholung je Satz",
      detail: `Zuletzt ${topLatest.reps} Wdh. sauber abgeschlossen.`,
    };
  }

  // Check stagnation across >= 3 sessions with no e1RM / rep improvement
  if (completedHistory.length >= 3) {
    const e1rms = completedHistory.slice(0, 3).map((sess) => {
      const s = sess.doneSets[0];
      return estimate1RM(s.weightKg, s.reps) ?? s.weightKg;
    });
    if (e1rms[0] <= e1rms[1] && e1rms[1] <= e1rms[2]) {
      return {
        status: "stagnation",
        badgeLabel: "Plateau erkannt",
        headline: "Stagnation über 3 Einheiten",
        detail: `Zuletzt keine Steigerung rund um ${formatWeight(topLatest.weightKg, unitSystem)} × ${topLatest.reps}. Prüfe Erholung, variiere die Wiederholungszahl (+1–2 Wdh.) oder ergänze optional 1 Arbeitssatz.`,
      };
    }
  }

  const avgRir =
    latest.doneSets.reduce((acc, s) => acc + (typeof s.rir === "number" ? s.rir : 2), 0) /
    latest.doneSets.length;

  // Very high RIR -> "Too easy"
  if (avgRir >= 3.5 && topLatest.reps >= 10) {
    const stepKg = unitSystem === "lb" ? 2.5 : 2.5;
    return {
      status: "too_easy",
      badgeLabel: "Zu leicht",
      headline: "Last deutlich zu leicht",
      detail: `Durchschnittlich ~${avgRir.toFixed(1).replace(".", ",")} RIR im letzten Training (${formatWeight(topLatest.weightKg, unitSystem)} × ${topLatest.reps}). Erhöhe auf ${formatWeight(topLatest.weightKg + stepKg, unitSystem)}, damit Reiz bei 1–2 RIR entsteht.`,
      suggestedWeightKg: topLatest.weightKg + stepKg,
    };
  }

  // Hit upper rep target cleanly -> increase weight
  const targetUpper = def?.defaultReps.includes("–")
    ? Number(def.defaultReps.split("–")[1]?.replace(/\D/g, "")) || 12
    : 12;

  if (topLatest.reps >= targetUpper && avgRir >= 1.5) {
    const stepKg = topLatest.weightKg >= 40 ? 2.5 : 1.25;
    return {
      status: "increase_weight",
      badgeLabel: "+Gewicht",
      headline: `Gewicht auf ${formatWeight(topLatest.weightKg + stepKg, unitSystem)} steigern`,
      detail: `Du hast das obere Ziel (${topLatest.reps} Wdh.) mit stabiler Technik und ${avgRir.toFixed(1).replace(".", ",")} RIR erreicht.`,
      suggestedWeightKg: topLatest.weightKg + stepKg,
    };
  }

  // If sets were < 3 and reps stagnating moderately, suggest volume bump
  if (latest.doneSets.length < 3 && avgRir >= 2) {
    return {
      status: "increase_volume",
      badgeLabel: "+1 Satz",
      headline: "Um 1 Arbeitssatz ergänzen",
      detail: `Mit ${latest.doneSets.length} Sätzen liegt noch Spielraum zum wöchentlichen Hypertrophieziel (10+ Sätze/Muskelgruppe).`,
    };
  }

  return {
    status: "increase_reps",
    badgeLabel: "+1 Wdh.",
    headline: `+1 Wdh. bei ${formatWeight(topLatest.weightKg, unitSystem)} anpeilen`,
    detail: `Zuletzt ${formatWeight(topLatest.weightKg, unitSystem)} × ${topLatest.reps}. Arbeite sauber bis zur Obergrenze des Wiederholungsbereichs.`,
    suggestedReps: topLatest.reps + 1,
  };
}

/**
 * Computes weekly working sets per macro muscle area across the last N days.
 */
export function computeWeeklyMuscleVolume(
  workouts: WorkoutLog[],
  catalog: ExerciseDefinition[] = EXERCISE_LIBRARY,
  daysBack = 7,
  age?: number
): Array<{ muscle: string; sets: number; targetNote: string }> {
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const cutoffMs = Date.now() - daysBack * 86400_000;
  const minor = isMinorAge(age);

  const counts = new Map<string, number>();
  for (const w of workouts) {
    if (w.status !== "completed") continue;
    const ts = Date.parse(w.dateKey);
    if (!Number.isFinite(ts) || ts < cutoffMs) continue;

    for (const exLog of w.exercises) {
      const doneCount = exLog.sets.filter((s) => s.done).length;
      if (doneCount === 0) continue;
      const def = byId.get(exLog.exerciseId);
      const muscle = def?.primaryMuscle || "Sonstiges";
      counts.set(muscle, (counts.get(muscle) || 0) + doneCount);
    }
  }

  const targetNote = minor
    ? "Altersgerechter Richtwert: ~6–10 Sätze/Woche"
    : "Richtwert: ~10–18 Sätze/Woche (Schoenfeld 2017 / Pelland 2026)";

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([muscle, sets]) => ({ muscle, sets, targetNote }));
}

/**
 * Computes concrete numerical workout analysis metrics fed into Gemini and the UI
 * so workout analyses explain actual sets, volume changes, progression, and recovery.
 */
export function buildWorkoutAnalysisMetrics(
  workout: WorkoutLog,
  pastWorkouts: WorkoutLog[],
  profile?: Partial<UserProfile>,
  catalog: ExerciseDefinition[] = EXERCISE_LIBRARY
): WorkoutDetailedMetrics {
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const completedSets = workout.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.done).length,
    0
  );

  // Muscle distribution within this workout
  const muscleCounts = new Map<string, number>();
  for (const ex of workout.exercises) {
    const setsDone = ex.sets.filter((s) => s.done).length;
    if (setsDone === 0) continue;
    const def = byId.get(ex.exerciseId);
    const key = def?.primaryMuscle || "Sonstiges";
    muscleCounts.set(key, (muscleCounts.get(key) || 0) + setsDone);
  }

  const muscleDistribution = Array.from(muscleCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([muscle, sets]) => ({
      muscle,
      sets,
      sharePct: completedSets > 0 ? Math.round((sets / completedSets) * 100) : 0,
    }));

  // Find most recent prior completed workout with same title or overlapping exercises
  const priors = pastWorkouts.filter(
    (w) => w.id !== workout.id && w.status === "completed" && w.dateKey <= workout.dateKey
  );
  const currentIds = new Set(workout.exercises.map((e) => e.exerciseId));
  const previousSimilar = priors.find(
    (w) => w.title === workout.title || w.exercises.some((e) => currentIds.has(e.exerciseId))
  );

  const previousSimilarVolumeKg = previousSimilar ? previousSimilar.totalVolumeKg : null;
  const volumeDeltaPct =
    previousSimilarVolumeKg && previousSimilarVolumeKg > 0 && workout.totalVolumeKg > 0
      ? Math.round(((workout.totalVolumeKg - previousSimilarVolumeKg) / previousSimilarVolumeKg) * 1000) / 10
      : null;

  // Per-exercise progression snapshot vs prior history
  const unitSystem: UnitSystem = profile?.unitSystem === "lb" ? "lb" : "kg";
  const exerciseProgressions = workout.exercises.slice(0, 10).map((ex) => {
    const done = ex.sets.filter((s) => s.done);
    const top = done[0];
    const bestSetLabel = !top
      ? "Keine Sätze"
      : ex.isTimed
        ? `${top.durationSec ?? 30} s`
        : ex.isBodyweight
          ? `${top.reps} Wdh.`
          : `${formatWeight(top.weightKg, unitSystem)} × ${top.reps}`;

    const prog = evaluateIntelligentProgression(
      ex.exerciseId,
      [workout, ...priors],
      unitSystem,
      catalog
    );
    return {
      exerciseId: ex.exerciseId,
      name: ex.name,
      bestSetLabel,
      progressionNote: prog?.headline || "Solide Basis protokolliert",
    };
  });

  // Recovery time since most recent previous workout
  let recoveryHoursSinceLast: number | null = null;
  if (priors[0]) {
    const tCurr = Date.parse(workout.createdAt || workout.dateKey);
    const tPrev = Date.parse(priors[0].createdAt || priors[0].dateKey);
    if (Number.isFinite(tCurr) && Number.isFinite(tPrev) && tCurr > tPrev) {
      recoveryHoursSinceLast = Math.round((tCurr - tPrev) / 3600_000);
    }
  }

  const weeklyMuscleSets = computeWeeklyMuscleVolume(
    [workout, ...priors],
    catalog,
    7,
    profile?.age
  );

  const highRpeRecent = priors.slice(0, 5).filter((w) => typeof w.rpe === "number" && w.rpe >= 9).length;
  const deloadFlag = highRpeRecent >= 3 && (workout.rpe ?? 0) >= 8.5;

  return {
    completedSets,
    totalVolumeKg: workout.totalVolumeKg,
    previousSimilarVolumeKg,
    volumeDeltaPct,
    muscleDistribution,
    weeklyMuscleSets,
    exerciseProgressions,
    recoveryHoursSinceLast,
    deloadFlag,
  };
}

export { TRAINING_SCIENCE_RULES };
