import { EXERCISE_LIBRARY } from "../data/exercises";
import type {
  EquipmentId,
  ExerciseDefinition,
  HypertrophyEnvironmentId,
  MuscleGroup,
  SubMuscleGroupId,
  TrainingEnvironment,
} from "../types/fitness";

export interface ExercisePromptEntry {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  subMuscles: SubMuscleGroupId[];
  trainingType: ExerciseDefinition["trainingType"];
  pattern: ExerciseDefinition["pattern"];
  difficulty: ExerciseDefinition["difficulty"];
  equipment: EquipmentId[];
  isBodyweight?: boolean;
  isTimed?: boolean;
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
  evidenceType: ExerciseDefinition["evidenceType"];
  studyIds: string[];
  safetyNote: string;
}

/**
 * Clean Data-Source Adapter Interface.
 * Enables swapping the local curated database with an authorized external API
 * (e.g. an officially licensed Seto endpoint) without rewriting UI or AI planner logic.
 */
export interface ExerciseDataSource {
  sourceName: string;
  getAll(): ExerciseDefinition[];
  getById(id: string): ExerciseDefinition | undefined;
}

class LocalCuratedExerciseSource implements ExerciseDataSource {
  sourceName = "FORM Kuratierte Evidenz-Datenbank (mit Seto-Referenzlinks)";
  private byId = new Map(EXERCISE_LIBRARY.map((ex) => [ex.id, ex]));

  getAll(): ExerciseDefinition[] {
    return EXERCISE_LIBRARY;
  }

  getById(id: string): ExerciseDefinition | undefined {
    return this.byId.get(id);
  }
}

let activeSource: ExerciseDataSource = new LocalCuratedExerciseSource();

export function setExerciseDataSource(source: ExerciseDataSource): void {
  activeSource = source;
}

export function getActiveExerciseSourceName(): string {
  return activeSource.sourceName;
}

export function getCatalogExercises(): ExerciseDefinition[] {
  return activeSource.getAll();
}

export function findCatalogExerciseById(id: string): ExerciseDefinition | undefined {
  return activeSource.getById(id);
}

export function filterCatalogForEquipment(
  availableEquipment: EquipmentId[],
  excludedIds: string[] = []
): ExerciseDefinition[] {
  const equipSet = new Set<EquipmentId>(["bodyweight", "floor_mat", ...availableEquipment]);
  const blocked = new Set(excludedIds);
  return getCatalogExercises().filter(
    (ex) => !blocked.has(ex.id) && ex.equipment.every((eq) => equipSet.has(eq))
  );
}

/**
 * Maps an exercise to all Hypertrophy Environments (A..E) where it genuinely belongs.
 */
export function getEnvironmentCategoriesForExercise(
  ex: ExerciseDefinition
): HypertrophyEnvironmentId[] {
  const envs: HypertrophyEnvironmentId[] = [];
  const eq = new Set(ex.equipment);

  if (eq.has("machines") || eq.has("cables")) {
    envs.push("A_gym_machines");
  }
  if (eq.has("barbell") || eq.has("pullup_bar")) {
    envs.push("B_gym_free_weights");
  }
  if (eq.has("dumbbells") || eq.has("kettlebell")) {
    envs.push("C_home_dumbbells");
    // Dumbbells + bench exercises are also top options in a free-weight gym
    if (!envs.includes("B_gym_free_weights")) {
      envs.push("B_gym_free_weights");
    }
  }
  if (eq.has("resistance_bands")) {
    envs.push("D_resistance_bands");
  }
  if (ex.isBodyweight || (eq.has("bodyweight") && !eq.has("machines") && !eq.has("cables"))) {
    envs.push("E_bodyweight");
  }
  return envs;
}

export function mapTrainingEnvironmentToHypertrophyId(
  env?: TrainingEnvironment
): HypertrophyEnvironmentId {
  if (!env) return "E_bodyweight";
  const eq = new Set(env.equipment);
  if (eq.has("machines") || eq.has("cables")) return "A_gym_machines";
  if (eq.has("barbell")) return "B_gym_free_weights";
  if (eq.has("dumbbells") || eq.has("kettlebell")) return "C_home_dumbbells";
  if (eq.has("resistance_bands")) return "D_resistance_bands";
  return "E_bodyweight";
}

/**
 * Simple keyword restriction filter to keep painful patterns out of RAG candidate sets.
 */
export function isRestrictedForUser(ex: ExerciseDefinition, restrictionsText: string): boolean {
  const r = restrictionsText.trim().toLowerCase();
  if (!r) return false;
  const text = `${ex.name} ${ex.safetyNote} ${ex.pattern} ${ex.primaryMuscle}`.toLowerCase();
  if (/knie/.test(r) && (/kniebeuge|squat|lunge|beinstrecker|hack/.test(text))) {
    return true;
  }
  if (/schulter/.test(r) && (/überkopf|overhead|pike|seitheben/.test(text))) {
    return true;
  }
  if (/unter.*rücken|bandscheib|lenden/.test(r) && (/langhantelrudern|kreuzheben|rdl|back-extension|back squat/.test(text))) {
    return true;
  }
  if (/handgelenk/.test(r) && (/wrist|liegestütz|push-up/.test(text))) {
    return true;
  }
  return false;
}

/**
 * RAG retrieval step: returns a concise, high-relevance candidate list filtered by
 * available equipment, user focus muscles, and restriction exclusions.
 */
export function queryExercisesForRAG(params: {
  availableEquipment: EquipmentId[];
  focusMuscles?: MuscleGroup[];
  subMuscles?: SubMuscleGroupId[];
  restrictions?: string;
  excludedIds?: string[];
  maxCandidates?: number;
}): ExerciseDefinition[] {
  const compatible = filterCatalogForEquipment(params.availableEquipment, params.excludedIds);
  const filtered = params.restrictions
    ? compatible.filter((ex) => !isRestrictedForUser(ex, params.restrictions!))
    : compatible;

  // Fallback to full compatible set only if restriction excluded almost everything
  const pool = filtered.length >= 4 ? filtered : compatible;
  const focusSet = new Set(params.focusMuscles || []);
  const subSet = new Set(params.subMuscles || []);

  const scored = pool.map((ex) => {
    let score = 0;
    if (ex.evidence.quality === "Hoch") score += 4;
    else if (ex.evidence.quality === "Moderat") score += 2;
    if (ex.trainingType === "Verbundübung") score += 2;
    if (focusSet.has(ex.primaryMuscle)) score += 3;
    if (ex.subMuscles.some((s) => subSet.has(s))) score += 4;
    return { ex, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, params.maxCandidates ?? 28).map((s) => s.ex);
}

export function getCatalogPromptDigest(
  availableEquipment?: EquipmentId[],
  restrictions?: string
): ExercisePromptEntry[] {
  const list = availableEquipment
    ? queryExercisesForRAG({ availableEquipment, restrictions })
    : getCatalogExercises();

  return list.map((ex) => ({
    id: ex.id,
    name: ex.name,
    primaryMuscle: ex.primaryMuscle,
    subMuscles: ex.subMuscles,
    trainingType: ex.trainingType,
    pattern: ex.pattern,
    difficulty: ex.difficulty,
    equipment: ex.equipment,
    isBodyweight: ex.isBodyweight,
    isTimed: ex.isTimed,
    defaultSets: ex.defaultSets,
    defaultReps: ex.defaultReps,
    defaultRestSec: ex.defaultRestSec,
    evidenceType: ex.evidenceType,
    studyIds: ex.studyIds,
    safetyNote: ex.safetyNote,
  }));
}

export function isValidCatalogExerciseId(id: string): boolean {
  return Boolean(findCatalogExerciseById(id));
}
