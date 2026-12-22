export type MainTab = "heute" | "training" | "fortschritt" | "ernaehrung" | "profil";
export type TrainingSubTab = "plan" | "uebungen" | "ranking" | "umgebungen" | "verlauf";
export type ProfileSubTab = "coach" | "leaderboard" | "freunde" | "einstellungen";

export type UnitSystem = "kg" | "lb";
export type ThemeMode = "dark" | "light" | "system";
export type Language = "de" | "en";

export type EquipmentId =
  | "bodyweight"
  | "floor_mat"
  | "chair_sturdy"
  | "table_sturdy"
  | "dumbbells"
  | "barbell"
  | "bench"
  | "pullup_bar"
  | "resistance_bands"
  | "cables"
  | "machines"
  | "kettlebell";

export type EnvironmentPreset = "home_bodyweight" | "home_weights" | "gym" | "custom";

export type MuscleGroup =
  | "Brust"
  | "Rücken"
  | "Beine"
  | "Schultern"
  | "Arme"
  | "Core"
  | "Mobilität";

export type SubMuscleGroupId =
  | "chest_overall"
  | "chest_upper"
  | "chest_mid"
  | "back_lat"
  | "back_upper"
  | "back_traps"
  | "back_erectors"
  | "shoulders_front"
  | "shoulders_side"
  | "shoulders_rear"
  | "arms_biceps"
  | "arms_triceps"
  | "arms_forearms"
  | "legs_quads"
  | "legs_hamstrings"
  | "legs_glutes"
  | "legs_calves"
  | "core_rectus"
  | "core_obliques"
  | "core_deep";

export type HypertrophyEnvironmentId =
  | "A_gym_machines"
  | "B_gym_free_weights"
  | "C_home_dumbbells"
  | "D_resistance_bands"
  | "E_bodyweight";

export type MovementPattern =
  | "Push"
  | "Pull"
  | "Squat"
  | "Hinge"
  | "Core"
  | "Carry"
  | "Mobility";

export type TrainingType =
  | "Verbundübung"
  | "Isolationsübung"
  | "Rumpf & Stabilität"
  | "Mobilität";

export type Difficulty = "Einsteiger" | "Mittel" | "Fortgeschritten";

export type EvidenceBasisType =
  | "Direkte Hypertrophie-Evidenz & Biomechanik"
  | "Direkte Evidenz (Moderat)"
  | "Überwiegend biomechanische Einschätzung";

export interface ExerciseEvidence {
  quality: "Hoch" | "Moderat" | "Begrenzt";
  note: string;
  sourceLabel: string;
  lastReviewed: string;
}

export interface BiomechanicalProfile {
  tensionRegion: string;
  overloadability: string;
  stability: string;
  stimulusToFatigue: string;
}

export type ExerciseAnimationKind =
  | "squat"
  | "pushup"
  | "row"
  | "hinge"
  | "plank"
  | "press"
  | "curl"
  | "mobility"
  | "lunge"
  | "pulldown"
  | "lateral"
  | "calf"
  | "triceps"
  | "core_flex"
  | "fly";

export interface ExerciseDefinition {
  id: string;
  name: string;
  altNames: string[];
  primaryMuscle: MuscleGroup;
  subMuscles: SubMuscleGroupId[];
  secondaryMuscles: string[];
  pattern: MovementPattern;
  trainingType: TrainingType;
  difficulty: Difficulty;
  equipment: EquipmentId[];
  isBodyweight?: boolean;
  isTimed?: boolean;
  isUnilateral?: boolean;
  startingPosition: string;
  steps: string[];
  breathing: string;
  rom: string;
  commonMistakes: string[];
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
  defaultRir: string;
  regression: string;
  progression: string;
  safetyNote: string;
  evidence: ExerciseEvidence;
  evidenceType: EvidenceBasisType;
  studyIds: string[];
  biomechanicalProfile: BiomechanicalProfile;
  animationKind: ExerciseAnimationKind;
}

export interface ScientificStudy {
  id: string;
  shortTitle: string;
  authors: string;
  year: number;
  journal: string;
  pmid?: string;
  url: string;
  summaryDe: string;
  keyFindingsDe: string[];
  evidenceType: "Meta-Analyse" | "Systematisches Review" | "Konsensus-Statement";
}

export interface MuscleGroupMeta {
  id: SubMuscleGroupId;
  macroArea: "Brust" | "Rücken" | "Schultern" | "Arme" | "Beine" | "Bauch";
  label: string;
  anatomyNote: string;
  weeklySetsOptimalAdult: string;
  weeklySetsMinorMax: string;
}

export interface ExerciseTempo {
  eccentricSec: number;
  pauseSec: number;
  concentricSec: number;
  topPauseSec?: number;
}

export interface ExerciseMediaMeta {
  exerciseId: string;
  animationKind: ExerciseAnimationKind;
  motionCueDe: string;
  tempo: ExerciseTempo;
  videoUrl?: string;
  videoAttribution?: string;
  embedUrl?: string;
  setoReferenceUrl?: string;
  setoReferenceLabel?: string;
}

export interface ExerciseRankingEntry {
  rank: number;
  exerciseId: string;
  subMuscleId: SubMuscleGroupId;
  environmentId: HypertrophyEnvironmentId;
  evidenceType: EvidenceBasisType;
  evidenceLevel: "Stark" | "Moderat" | "Biomechanik-Fokus";
  rationaleDe: string;
  biomechanicsSummaryDe: string;
  studyIds: string[];
}

export type ProgressionStatus =
  | "increase_weight"
  | "increase_reps"
  | "increase_volume"
  | "too_easy"
  | "stagnation"
  | "deload_needed"
  | "maintain";

export interface IntelligentProgression {
  status: ProgressionStatus;
  badgeLabel: string;
  headline: string;
  detail: string;
  suggestedWeightKg?: number;
  suggestedReps?: number;
}

export interface WorkoutDetailedMetrics {
  completedSets: number;
  totalVolumeKg: number;
  previousSimilarVolumeKg: number | null;
  volumeDeltaPct: number | null;
  muscleDistribution: Array<{ muscle: string; sets: number; sharePct: number }>;
  weeklyMuscleSets: Array<{ muscle: string; sets: number; targetNote: string }>;
  exerciseProgressions: Array<{
    exerciseId: string;
    name: string;
    bestSetLabel: string;
    progressionNote: string;
  }>;
  recoveryHoursSinceLast: number | null;
  deloadFlag: boolean;
}

export interface TrainingEnvironment {
  id: string;
  name: string;
  preset: EnvironmentPreset;
  equipment: EquipmentId[];
  durationMinutes: number;
  daysPerWeek: number;
  goal: string;
  preferredMuscles?: MuscleGroup[];
  excludedExerciseIds?: string[];
  notes?: string;
}

export interface PlanExerciseSlot {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec: number;
  rir: string;
  progressionRule: string;
  techniqueCue?: string;
  swappedFromId?: string;
}

export interface PlanDay {
  id: string;
  dayIndex: number; // 0 = Mo .. 6 = So
  label: string;
  isRestDay: boolean;
  focus: string;
  estimatedMinutes: number;
  exercises: PlanExerciseSlot[];
}

export interface TrainingPlan {
  id: string;
  name: string;
  environmentId: string;
  goal: string;
  experience: Difficulty;
  rationale: string;
  selectedStudyIds?: string[];
  days: PlanDay[];
  isActive: boolean;
  updatedAt: string;
}

export interface WorkoutSetEntry {
  id: string;
  reps: number;
  weightKg: number;
  durationSec?: number;
  rir?: number;
  done: boolean;
  note?: string;
}

export interface WorkoutExerciseLog {
  exerciseId: string;
  name: string;
  isBodyweight?: boolean;
  isTimed?: boolean;
  sets: WorkoutSetEntry[];
}

export interface WorkoutLog {
  id: string;
  title: string;
  dateKey: string; // YYYY-MM-DD in user timezone
  environmentId?: string;
  planDayId?: string;
  durationSeconds: number;
  totalSets: number;
  totalVolumeKg: number;
  exercises: WorkoutExerciseLog[];
  rpe?: number;
  status: "in_progress" | "completed";
  notes?: string;
  aiAnalysis?: string;
  xpEarned?: number;
  prCount?: number;
  createdAt: string;
}

export interface NutritionLog {
  id: string;
  dateKey: string;
  time: string;
  name: string;
  proteinGrams: number;
  calories?: number;
  carbsGrams?: number;
  fatGrams?: number;
  isEstimate: boolean;
}

export interface HydrationLog {
  id: string;
  dateKey: string;
  time: string;
  label: string;
  amountMl: number;
}

export interface SupplementLog {
  id: string;
  dateKey: string;
  time: string;
  product: string;
  amount: string;
  note?: string;
}

export interface BodyMeasurement {
  id: string;
  dateKey: string;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  note?: string;
}

export interface DailyTask {
  id: string;
  dateKey: string;
  title: string;
  category: "workout" | "recovery" | "hydration" | "mobility" | "walk";
  completed: boolean;
  xpReward: number;
}

export interface CoachSuggestedAction {
  type: "log_workout_set" | "log_nutrition" | "log_hydration" | "adapt_plan";
  summary?: string;
  exerciseName?: string;
  sets?: number;
  reps?: number;
  weightKg?: number;
  rir?: number;
  name?: string;
  proteinGrams?: number;
  calories?: number;
  isEstimate?: boolean;
  label?: string;
  amountMl?: number;
  targetPreset?: "home_bodyweight" | "home_weights" | "gym";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  suggestedAction?: CoachSuggestedAction | null;
  actionConfirmed?: boolean;
  actionDismissed?: boolean;
}

export interface PrivacySettings {
  shareWorkouts: boolean;
  shareDays: boolean;
  shareXp: boolean;
  allowAiContext: boolean;
  saveChatHistory: boolean;
  notificationsEnabled: boolean;
  challengesEnabled: boolean;
  quietHours?: string;
}

export interface FriendRecord {
  id: string;
  displayName: string;
  status: "accepted" | "pending_incoming" | "pending_outgoing" | "blocked";
  workoutsCount?: number;
  activeDays?: number;
  xp?: number;
  sharedFieldsLabel: string;
}

export interface FriendGroup {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  metric: "workouts" | "days" | "xp";
  membersCount: number;
}

export type BiologicalSex = "female" | "male" | "diverse" | "unspecified";
export type FitnessGoalKey =
  | "muscle_gain"
  | "strength"
  | "fat_loss_maintain"
  | "health_endurance";

export interface OnboardingTargets {
  proteinGoalGrams: number;
  hydrationGoalMl: number;
  annualWorkoutGoal: number;
  maintenanceKcal?: number;
  bmrKcal?: number;
  rationale: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  unitSystem: UnitSystem;
  language: Language;
  timezone: string;
  theme: ThemeMode;
  annualWorkoutGoal: number;
  proteinGoalGrams: number;
  hydrationGoalMl: number;
  friendCode: string;
  xp: number;
  weeklyXp?: number;
  weeklyXpKey?: string;
  league?: LeagueId;
  streakDays: number;
  prCelebrationsEnabled?: boolean;
  takesCreatine?: boolean;
  customProteinPerKg?: number;
  sharePublicLeaderboard?: boolean;
  onboardingComplete: boolean;
  walkthroughCompleted: boolean;
  age?: number;
  weightKg?: number;
  heightCm?: number;
  sex?: BiologicalSex;
  fitnessGoal?: FitnessGoalKey;
  experienceLevel?: Difficulty;
  daysPerWeek?: number;
  sessionMinutes?: number;
  restrictions?: string;
  focusMuscles?: MuscleGroup[];
  privacy: PrivacySettings;
  activeEnvironmentId: string;
  activePlanId: string;
}

export type LeagueId = "bronze" | "silver" | "gold" | "platinum" | "diamond";
export type LeaderboardSeason = "weekly" | "alltime";

export interface LeaderboardEntry {
  id: string;
  displayName: string;
  weeklyXp: number;
  totalXp: number;
  league: LeagueId;
  workoutsCount: number;
  activeDays: number;
  joinedAtIso: string;
  joinedLabel: string;
  isCurrentUser?: boolean;
  /** Strictly populated by server ONLY for cryptographically verified admin accounts. */
  isBot?: boolean;
}

export interface PersonalRecordEvent {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  previousBestKg: number;
  previousE1rm: number | null;
  newE1rm: number | null;
  cheerText: string;
}

export interface AppState {
  profile: UserProfile;
  environments: TrainingEnvironment[];
  plans: TrainingPlan[];
  workouts: WorkoutLog[];
  activeWorkout: WorkoutLog | null;
  nutritionLogs: NutritionLog[];
  hydrationLogs: HydrationLog[];
  supplementLogs: SupplementLog[];
  measurements: BodyMeasurement[];
  dailyTasks: DailyTask[];
  restDayKeys: string[];
  chatMessages: ChatMessage[];
  friends: FriendRecord[];
  groups: FriendGroup[];
}
