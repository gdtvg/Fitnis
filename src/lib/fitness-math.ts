import type {
  BiologicalSex,
  Difficulty,
  EquipmentId,
  ExerciseDefinition,
  FitnessGoalKey,
  OnboardingTargets,
  PlanDay,
  PlanExerciseSlot,
  TrainingEnvironment,
  TrainingPlan,
  UnitSystem,
  WorkoutExerciseLog,
  WorkoutLog,
} from "../types/fitness";

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

/**
 * Generates every YYYY-MM-DD key from Jan 1 through Dec 31 for the given year.
 * Handles leap years (366 days) deterministically without DST drift.
 */
export function getYearDateKeys(year: number): string[] {
  const days: string[] = [];
  const cursor = new Date(Date.UTC(year, 0, 1));
  while (cursor.getUTCFullYear() === year) {
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, "0");
    const d = String(cursor.getUTCDate()).padStart(2, "0");
    days.push(`${y}-${m}-${d}`);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/**
 * Formats a Date into YYYY-MM-DD in the user's configured IANA timezone (DST-safe).
 */
export function getDateKeyInTimezone(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value || "2026";
    const m = parts.find((p) => p.type === "month")?.value || "01";
    const d = parts.find((p) => p.type === "day")?.value || "01";
    return `${y}-${m}-${d}`;
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const rd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ry}-${rm}-${rd}`;
}

export function calculateWorkoutVolumeKg(exercises: WorkoutExerciseLog[]): number {
  let total = 0;
  for (const ex of exercises) {
    if (ex.isTimed || ex.isBodyweight) continue;
    for (const set of ex.sets) {
      if (!set.done) continue;
      if (set.weightKg > 0 && set.reps > 0) {
        total += set.weightKg * set.reps;
      }
    }
  }
  return Math.round(total * 10) / 10;
}

export function countCompletedSets(exercises: WorkoutExerciseLog[]): number {
  let total = 0;
  for (const ex of exercises) {
    for (const set of ex.sets) {
      if (set.done) total += 1;
    }
  }
  return total;
}

/**
 * Counts consecutive active/planned days backwards from today (or yesterday if today isn't logged yet).
 * Planned rest days preserve the streak instead of punishing recovery.
 */
export function calculateStreakDays(
  workoutDateKeys: string[],
  restDayDateKeys: string[],
  todayKey: string
): number {
  const trained = new Set(workoutDateKeys);
  const rested = new Set(restDayDateKeys);

  let cursor = todayKey;
  if (!trained.has(cursor) && !rested.has(cursor)) {
    cursor = shiftDateKey(todayKey, -1);
  }

  let streak = 0;
  let activeCount = 0;
  for (let i = 0; i < 400; i++) {
    if (trained.has(cursor)) {
      streak += 1;
      activeCount += 1;
    } else if (rested.has(cursor)) {
      streak += 1;
    } else {
      break;
    }
    cursor = shiftDateKey(cursor, -1);
  }
  return activeCount > 0 ? streak : 0;
}

/**
 * Transparent, capped XP calculation rewarding consistency rather than extreme volume.
 */
export function calculateWorkoutXp(workout: Pick<WorkoutLog, "totalSets" | "durationSeconds">): {
  total: number;
  breakdown: Array<{ label: string; points: number }>;
} {
  const breakdown: Array<{ label: string; points: number }> = [];
  if (workout.totalSets > 0) {
    breakdown.push({ label: "Einheit abgeschlossen", points: 40 });
    const setBonus = Math.min(40, workout.totalSets * 3);
    breakdown.push({ label: `Protokollierte Sätze (gedeckelt)`, points: setBonus });
  }
  if (workout.durationSeconds >= 600) {
    breakdown.push({ label: "Konstanz-Bonus (≥ 10 Min.)", points: 20 });
  }
  const total = Math.min(120, breakdown.reduce((sum, item) => sum + item.points, 0));
  return { total, breakdown };
}

export function convertWeight(kg: number, unit: UnitSystem): number {
  if (unit === "lb") return Math.round(kg * 2.20462 * 10) / 10;
  return Math.round(kg * 10) / 10;
}

export function formatWeight(kg: number, unit: UnitSystem): string {
  const value = convertWeight(kg, unit);
  return `${value.toLocaleString("de-DE", { maximumFractionDigits: 1 })} ${unit}`;
}

/**
 * Estimates 1RM using Epley only for moderate rep ranges (1..12) to avoid inflated guesses.
 */
export function estimate1RM(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > 12) return null;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function isExerciseCompatible(
  exercise: ExerciseDefinition,
  availableEquipment: EquipmentId[]
): boolean {
  const available = new Set<EquipmentId>(["bodyweight", "floor_mat", ...availableEquipment]);
  return exercise.equipment.every((eq) => available.has(eq));
}

/**
 * Finds the closest evidence-based alternative exercise for a new training environment,
 * preserving movement pattern and primary muscle group whenever possible.
 */
export function adaptExerciseForEnvironment(
  exercise: ExerciseDefinition,
  availableEquipment: EquipmentId[],
  catalog: ExerciseDefinition[]
): ExerciseDefinition {
  if (isExerciseCompatible(exercise, availableEquipment)) {
    return exercise;
  }
  const compatible = catalog.filter(
    (c) => c.id !== exercise.id && isExerciseCompatible(c, availableEquipment)
  );
  const sameBoth = compatible.find(
    (c) => c.primaryMuscle === exercise.primaryMuscle && c.pattern === exercise.pattern
  );
  if (sameBoth) return sameBoth;
  const sameMuscle = compatible.find((c) => c.primaryMuscle === exercise.primaryMuscle);
  if (sameMuscle) return sameMuscle;
  const samePattern = compatible.find((c) => c.pattern === exercise.pattern);
  if (samePattern) return samePattern;
  return compatible[0] || exercise;
}

export function adaptPlanToEnvironment(
  sourcePlan: TrainingPlan,
  targetEnv: TrainingEnvironment,
  catalog: ExerciseDefinition[]
): { adaptedPlan: TrainingPlan; swappedCount: number } {
  const byId = new Map(catalog.map((e) => [e.id, e]));
  let swappedCount = 0;

  const days: PlanDay[] = sourcePlan.days.map((day) => {
    if (day.isRestDay) return { ...day, exercises: [] };
    const exercises = day.exercises.map((slot) => {
      const original = byId.get(slot.exerciseId);
      if (!original) return slot;
      const replacement = adaptExerciseForEnvironment(original, targetEnv.equipment, catalog);
      if (replacement.id !== original.id) {
        swappedCount += 1;
        return {
          ...slot,
          exerciseId: replacement.id,
          swappedFromId: original.id,
        };
      }
      return { ...slot, swappedFromId: undefined };
    });
    return {
      ...day,
      estimatedMinutes: Math.min(day.estimatedMinutes, targetEnv.durationMinutes),
      exercises,
    };
  });

  return {
    swappedCount,
    adaptedPlan: {
      ...sourcePlan,
      id: `plan-${Date.now().toString(36)}`,
      name: `${sourcePlan.name.split(" (")[0]} (${targetEnv.name})`,
      environmentId: targetEnv.id,
      rationale: `Angepasst an „${targetEnv.name}“ (${swappedCount} ${swappedCount === 1 ? "Übung ersetzt" : "Übungen ersetzt"}). Originalplan bleibt unverändert gespeichert.`,
      days,
      isActive: true,
      updatedAt: new Date().toISOString(),
    },
  };
}

export function generateWeeklyPlan(
  params: {
    name: string;
    environment: TrainingEnvironment;
    goal: string;
    experience: Difficulty;
    daysPerWeek: number;
  },
  catalog: ExerciseDefinition[]
): TrainingPlan {
  const compatible = catalog.filter((ex) =>
    isExerciseCompatible(ex, params.environment.equipment)
  );
  const pick = (pattern: ExerciseDefinition["pattern"], fallbackMuscle?: ExerciseDefinition["primaryMuscle"]) => {
    const match = compatible.find((e) => e.pattern === pattern);
    if (match) return match;
    if (fallbackMuscle) {
      return compatible.find((e) => e.primaryMuscle === fallbackMuscle) || compatible[0];
    }
    return compatible[0];
  };

  const count = Math.max(2, Math.min(5, params.daysPerWeek));
  const dayNames = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
  const scheduleMap: Record<number, number[]> = {
    2: [0, 3],
    3: [0, 2, 4],
    4: [0, 1, 3, 4],
    5: [0, 1, 2, 4, 5],
  };
  const activeIndices = new Set(scheduleMap[count] || [0, 2, 4]);
  const baseSets = params.experience === "Einsteiger" ? 2 : params.experience === "Fortgeschritten" ? 4 : 3;
  const targetReps = params.goal === "Kraft" ? "5–8" : params.goal === "Ausdauer" ? "12–16" : "8–12";
  const targetRir = params.experience === "Einsteiger" ? "2–3 RIR" : "1–2 RIR";

  const coreA = [
    pick("Squat", "Beine"),
    pick("Push", "Brust"),
    pick("Pull", "Rücken"),
    pick("Core", "Core"),
  ].filter(Boolean);

  const coreB = [
    pick("Hinge", "Beine"),
    compatible.find((e) => e.pattern === "Push" && e.id !== coreA[1]?.id) || pick("Push", "Schultern"),
    compatible.find((e) => e.pattern === "Pull" && e.id !== coreA[2]?.id) || pick("Pull", "Rücken"),
    pick("Mobility", "Mobilität") || pick("Core", "Core"),
  ].filter(Boolean);

  let sessionNum = 0;
  const days: PlanDay[] = dayNames.map((label, dayIndex) => {
    if (!activeIndices.has(dayIndex)) {
      return {
        id: `day-${dayIndex}`,
        dayIndex,
        label,
        isRestDay: true,
        focus: "Erholungstag",
        estimatedMinutes: 0,
        exercises: [],
      };
    }
    const useB = sessionNum % 2 === 1;
    sessionNum += 1;
    const pool = useB ? coreB : coreA;
    const unique = Array.from(new Map(pool.map((e) => [e.id, e])).values());
    return {
      id: `day-${dayIndex}`,
      dayIndex,
      label,
      isRestDay: false,
      focus: useB ? "Ganzkörper B · Zug & Rückseite" : "Ganzkörper A · Druck & Beine",
      estimatedMinutes: params.environment.durationMinutes,
      exercises: unique.map((ex) => ({
        exerciseId: ex.id,
        sets: ex.isTimed ? Math.min(3, baseSets) : baseSets,
        reps: ex.isTimed ? ex.defaultReps : targetReps,
        restSec: params.goal === "Kraft" ? 120 : ex.defaultRestSec,
        rir: ex.isTimed ? "Saubere Kontrolle" : targetRir,
        progressionRule: "Wenn alle Sätze sauber am oberen Wiederholungsende liegen, moderat steigern.",
      })),
    };
  });

  return {
    id: `plan-${Date.now().toString(36)}`,
    name: params.name,
    environmentId: params.environment.id,
    goal: params.goal,
    experience: params.experience,
    rationale: `Erstellt für ${params.daysPerWeek} Einheiten/Woche in „${params.environment.name}“ mit Fokus auf „${params.goal}“ (${params.experience}). Bevorzugt mehrgelenkige Grundbewegungen mit kontrollierter Nähe zum Muskelversagen.`,
    days,
    isActive: true,
    updatedAt: new Date().toISOString(),
  };
}

export function generateFriendCode(seed: string): string {
  const clean = seed.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = Math.abs(hash).toString(36).toUpperCase().padStart(6, "X").slice(0, 6);
  return `FORM-${code.slice(0, 3)}${code.slice(3, 6)}`;
}

export const FITNESS_GOAL_LABELS: Record<FitnessGoalKey, string> = {
  muscle_gain: "Muskelaufbau",
  strength: "Kraftaufbau",
  fat_loss_maintain: "Fettabbau & Erhalt",
  health_endurance: "Gesundheit & Ausdauer",
};

/**
 * Deterministic, conservative reference values calculated from optional body metrics.
 * Always presented as transparent orientation estimates, never medical prescriptions.
 */
export function calculateOnboardingTargets(input: {
  age?: number;
  weightKg?: number;
  heightCm?: number;
  sex?: BiologicalSex;
  fitnessGoal?: FitnessGoalKey;
  daysPerWeek?: number;
}): OnboardingTargets {
  const days = Math.max(1, Math.min(7, Math.round(input.daysPerWeek ?? 3)));
  const weight =
    typeof input.weightKg === "number" && input.weightKg >= 25 && input.weightKg <= 350
      ? input.weightKg
      : 72;
  const height =
    typeof input.heightCm === "number" && input.heightCm >= 100 && input.heightCm <= 250
      ? input.heightCm
      : undefined;
  const age =
    typeof input.age === "number" && input.age >= 12 && input.age <= 120
      ? input.age
      : undefined;
  const goal = input.fitnessGoal ?? "muscle_gain";

  // Protein orientation (g/kg body weight, conservative sport-science range)
  const proteinPerKg =
    goal === "fat_loss_maintain" ? 1.8 : goal === "muscle_gain" || goal === "strength" ? 1.6 : 1.3;
  const proteinGoalGrams = Math.max(50, Math.min(260, Math.round((weight * proteinPerKg) / 5) * 5));

  // Hydration orientation (ml/kg + light training buffer)
  const rawWater = weight * 33 + (days >= 4 ? 400 : 250);
  const hydrationGoalMl = Math.max(1500, Math.min(5000, Math.round(rawWater / 100) * 100));

  // Annual workout goal derived from planned weekly sessions (~48 active weeks)
  const annualWorkoutGoal = Math.max(24, Math.min(365, Math.round(days * 48)));

  let bmrKcal: number | undefined;
  let maintenanceKcal: number | undefined;
  if (height !== undefined && age !== undefined && input.weightKg !== undefined) {
    // Mifflin-St Jeor estimate; neutral offset when sex is diverse/unspecified
    const sexOffset =
      input.sex === "male" ? 5 : input.sex === "female" ? -161 : -78;
    bmrKcal = Math.round(10 * weight + 6.25 * height - 5 * age + sexOffset);
    const activityFactor = days <= 2 ? 1.35 : days <= 4 ? 1.5 : 1.65;
    maintenanceKcal = Math.round((bmrKcal * activityFactor) / 50) * 50;
  }

  const goalLabel = FITNESS_GOAL_LABELS[goal];
  const rationale = maintenanceKcal
    ? `Orientierungswerte für „${goalLabel}“ bei ${days} Einheiten/Woche (Mifflin-St Jeor Schätzung: ca. ${maintenanceKcal} kcal/Tag Erhaltungsbedarf, ${proteinGoalGrams} g Protein, ${(hydrationGoalMl / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} L Wasser).`
    : `Orientierungswerte für „${goalLabel}“ bei ${days} Einheiten/Woche (${proteinGoalGrams} g Protein, ${(hydrationGoalMl / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} L Wasser). Alle Werte sind unverbindliche Schätzungen.`;

  return {
    proteinGoalGrams,
    hydrationGoalMl,
    annualWorkoutGoal,
    bmrKcal,
    maintenanceKcal,
    rationale,
  };
}

/**
 * Strictly validates an AI-returned training plan payload against the real exercise catalog
 * so hallucinated IDs, invalid set counts, or malformed days can never enter app state.
 */
export function sanitizeGeneratedPlan(
  raw: unknown,
  catalog: ExerciseDefinition[],
  environment: TrainingEnvironment,
  fallbackMeta: {
    goalLabel: string;
    experience: Difficulty;
    daysPerWeek: number;
  }
): TrainingPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const dayNames = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

  if (!Array.isArray(obj.days) || obj.days.length === 0) return null;

  const days: PlanDay[] = dayNames.map((label, dayIndex) => {
    const rawDay = obj.days && Array.isArray(obj.days)
      ? (obj.days as Array<Record<string, unknown>>).find((d) => Number(d?.dayIndex) === dayIndex)
      : undefined;

    if (!rawDay || rawDay.isRestDay === true || !Array.isArray(rawDay.exercises) || rawDay.exercises.length === 0) {
      return {
        id: `day-${dayIndex}`,
        dayIndex,
        label,
        isRestDay: true,
        focus: typeof rawDay?.focus === "string" && rawDay.focus.trim() ? rawDay.focus.trim().slice(0, 60) : "Erholungstag",
        estimatedMinutes: 0,
        exercises: [],
      };
    }

    const validSlots: PlanExerciseSlot[] = [];
    const seen = new Set<string>();
    for (const item of rawDay.exercises as Array<Record<string, unknown>>) {
      const exId = String(item?.exerciseId || "").trim();
      const ex = byId.get(exId);
      if (!ex || seen.has(exId)) continue;
      seen.add(exId);
      const setsNum = Number(item?.sets);
      const restNum = Number(item?.restSec);
      validSlots.push({
        exerciseId: ex.id,
        sets: Number.isFinite(setsNum) ? Math.max(1, Math.min(6, Math.round(setsNum))) : ex.defaultSets,
        reps: typeof item?.reps === "string" && item.reps.trim() ? item.reps.trim().slice(0, 24) : ex.defaultReps,
        restSec: Number.isFinite(restNum) ? Math.max(20, Math.min(240, Math.round(restNum))) : ex.defaultRestSec,
        rir: typeof item?.rir === "string" && item.rir.trim() ? item.rir.trim().slice(0, 28) : ex.defaultRir,
        progressionRule:
          typeof item?.progressionRule === "string" && item.progressionRule.trim()
            ? item.progressionRule.trim().slice(0, 140)
            : "Wenn alle Sätze sauber am oberen Wiederholungsende liegen, moderat steigern.",
        ...(typeof item?.techniqueCue === "string" && item.techniqueCue.trim()
          ? { techniqueCue: item.techniqueCue.trim().slice(0, 160) }
          : {}),
      });
      if (validSlots.length >= 8) break;
    }

    if (validSlots.length === 0) {
      return {
        id: `day-${dayIndex}`,
        dayIndex,
        label,
        isRestDay: true,
        focus: "Erholungstag",
        estimatedMinutes: 0,
        exercises: [],
      };
    }

    const estMin = Number(rawDay.estimatedMinutes);
    return {
      id: `day-${dayIndex}`,
      dayIndex,
      label,
      isRestDay: false,
      focus: typeof rawDay.focus === "string" && rawDay.focus.trim() ? rawDay.focus.trim().slice(0, 64) : "Trainingseinheit",
      estimatedMinutes: Number.isFinite(estMin)
        ? Math.max(15, Math.min(180, Math.round(estMin)))
        : environment.durationMinutes,
      exercises: validSlots,
    };
  });

  const activeDaysCount = days.filter((d) => !d.isRestDay).length;
  if (activeDaysCount === 0) return null;

  const studyIds = Array.isArray(obj.selectedStudyIds)
    ? obj.selectedStudyIds.map((s) => String(s)).filter(Boolean).slice(0, 6)
    : undefined;

  return {
    id: `plan-${Date.now().toString(36)}`,
    name:
      typeof obj.name === "string" && obj.name.trim()
        ? obj.name.trim().slice(0, 90)
        : `KI-Plan · ${fallbackMeta.goalLabel} (${activeDaysCount}×)`,
    environmentId: environment.id,
    goal: fallbackMeta.goalLabel,
    experience: fallbackMeta.experience,
    rationale:
      typeof obj.rationale === "string" && obj.rationale.trim()
        ? obj.rationale.trim().slice(0, 900)
        : `Individuell erstellt für ${activeDaysCount} Einheiten/Woche in „${environment.name}“ (${fallbackMeta.experience}).`,
    ...(studyIds && studyIds.length ? { selectedStudyIds: studyIds } : {}),
    days,
    isActive: true,
    updatedAt: new Date().toISOString(),
  };
}
