import { useMemo, useState, type FormEvent } from "react";
import { Button, Card, EmptyState, SegmentedControl } from "@lenso/ui";
import {
  ArrowLeftRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  AppState,
  Difficulty,
  EquipmentId,
  ExerciseDefinition,
  MuscleGroup,
  PlanDay,
  TrainingEnvironment,
  TrainingPlan,
  TrainingSubTab,
  WorkoutLog,
} from "@/src/types/fitness";
import { EQUIPMENT_LABELS, EXERCISE_BY_ID, EXERCISE_LIBRARY } from "@/src/data/exercises";
import { STUDY_BY_ID } from "@/src/data/scientific-studies";
import {
  adaptPlanToEnvironment,
  formatWeight,
  generateWeeklyPlan,
} from "@/src/lib/fitness-math";
import { buildWorkoutAnalysisMetrics } from "@/src/lib/hypertrophy-engine";
import { ExerciseDetailModal } from "@/src/components/ExerciseDetailModal";
import { LiveExercisePlayer } from "@/src/components/LiveExercisePlayer";
import { HypertrophyRankingPanel } from "@/src/features/HypertrophyRankingPanel";

interface TrainingViewProps {
  state: AppState;
  onStartWorkout: (day?: PlanDay) => void;
  onSaveEnvironment: (env: TrainingEnvironment) => void;
  onDeleteEnvironment: (envId: string) => void;
  onSwitchEnvironment: (envId: string, adaptActivePlan: boolean, newPlan?: TrainingPlan) => void;
  onAddPlan: (plan: TrainingPlan) => void;
  onSetActivePlan: (planId: string) => void;
  onDeleteWorkout: (workoutId: string) => void;
  onAnalyzeWorkout: (workout: WorkoutLog) => Promise<void>;
  analyzingWorkoutId: string | null;
  onGenerateAiPlan?: () => void;
  generatingAiPlan?: boolean;
}

const MUSCLE_FILTERS: Array<MuscleGroup | "Alle"> = [
  "Alle",
  "Brust",
  "Rücken",
  "Schultern",
  "Arme",
  "Beine",
  "Core",
  "Mobilität",
];

const ALL_EQUIPMENT: EquipmentId[] = Object.keys(EQUIPMENT_LABELS) as EquipmentId[];

export function TrainingView({
  state,
  onStartWorkout,
  onSaveEnvironment,
  onDeleteEnvironment,
  onSwitchEnvironment,
  onAddPlan,
  onSetActivePlan,
  onDeleteWorkout,
  onAnalyzeWorkout,
  analyzingWorkoutId,
  onGenerateAiPlan,
  generatingAiPlan = false,
}: TrainingViewProps) {
  const [subTab, setSubTab] = useState<TrainingSubTab>("plan");
  const [searchQuery, setSearchQuery] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | "Alle">("Alle");
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | "Alle">("Alle");
  const [selectedExercise, setSelectedExercise] = useState<ExerciseDefinition | null>(null);
  const [previewSlotKey, setPreviewSlotKey] = useState<string | null>(null);
  const [previewCatalogId, setPreviewCatalogId] = useState<string | null>(null);

  // Progressive disclosure controls
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() => {
    const jsDay = new Date().getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  });
  const [showAllDays, setShowAllDays] = useState(false);
  const [showAllCatalog, setShowAllCatalog] = useState(false);
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(5);

  // Plan generator state
  const [showPlanBuilder, setShowPlanBuilder] = useState(false);
  const [planName, setPlanName] = useState("Mein Wochenplan");
  const [planGoal, setPlanGoal] = useState("Muskelaufbau");
  const [planExp, setPlanExp] = useState<Difficulty>("Einsteiger");
  const [planDays, setPlanDays] = useState(3);

  // Environment creator state
  const [showEnvForm, setShowEnvForm] = useState(false);
  const [envName, setEnvName] = useState("");
  const [envDuration, setEnvDuration] = useState(40);
  const [envDays, setEnvDays] = useState(3);
  const [envEquip, setEnvEquip] = useState<EquipmentId[]>(["bodyweight", "floor_mat"]);

  const activePlan =
    state.plans.find((p) => p.id === state.profile.activePlanId) ||
    state.plans.find((p) => p.isActive) ||
    state.plans[0];
  const activeEnv =
    state.environments.find((e) => e.id === state.profile.activeEnvironmentId) ||
    state.environments[0];

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (muscleFilter !== "Alle" && ex.primaryMuscle !== muscleFilter) return false;
      if (difficultyFilter !== "Alle" && ex.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.altNames.some((n) => n.toLowerCase().includes(q)) ||
        ex.primaryMuscle.toLowerCase().includes(q) ||
        ex.secondaryMuscles.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, muscleFilter, difficultyFilter]);

  // Curated fundamental exercises (top 6 high ROI exercises available in the user's active environment)
  const recommendedBaseExercises = useMemo(() => {
    const envEquip = new Set(activeEnv?.equipment || ["bodyweight"]);
    const available = EXERCISE_LIBRARY.filter((ex) =>
      ex.equipment.every((eq) => envEquip.has(eq))
    );
    // Prioritize compound multi-joint movements
    const compounds = available.filter((e) => e.trainingType === "Verbundübung");
    const pool = compounds.length >= 6 ? compounds : available;
    return pool.slice(0, 6);
  }, [activeEnv]);

  const handleCreatePlan = (e: FormEvent) => {
    e.preventDefault();
    if (!activeEnv) return;
    const plan = generateWeeklyPlan(
      {
        name: planName.trim() || "Wochenplan",
        environment: activeEnv,
        goal: planGoal,
        experience: planExp,
        daysPerWeek: planDays,
      },
      EXERCISE_LIBRARY
    );
    onAddPlan(plan);
    setShowPlanBuilder(false);
  };

  const handleCreateEnv = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = envName.trim();
    if (!cleaned) return;
    const env: TrainingEnvironment = {
      id: `env-${Date.now().toString(36)}`,
      name: cleaned,
      preset: "custom",
      equipment: envEquip.length ? envEquip : ["bodyweight"],
      durationMinutes: Math.max(15, Math.min(180, envDuration)),
      daysPerWeek: Math.max(1, Math.min(7, envDays)),
      goal: planGoal,
    };
    onSaveEnvironment(env);
    setEnvName("");
    setShowEnvForm(false);
  };

  const handleAdaptToEnv = (targetEnv: TrainingEnvironment) => {
    if (!activePlan) {
      onSwitchEnvironment(targetEnv.id, false);
      return;
    }
    const { adaptedPlan } = adaptPlanToEnvironment(activePlan, targetEnv, EXERCISE_LIBRARY);
    onSwitchEnvironment(targetEnv.id, true, adaptedPlan);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--form-ink-primary)]">
            Training
          </h1>
          <p className="mt-1 text-sm text-[var(--form-ink-secondary)]">
            Aktive Umgebung: {activeEnv?.name || "Keine"} · {EXERCISE_LIBRARY.length} kuratierte Übungen
          </p>
        </div>
        <Button variant="prominent" onClick={() => onStartWorkout()}>
          <Play className="h-4 w-4" aria-hidden="true" />
          Freie Einheit
        </Button>
      </div>

      <div className="overflow-x-auto">
        <SegmentedControl
          aria-label="Trainingsbereiche"
          value={subTab}
          onValueChange={(v) => setSubTab(v as TrainingSubTab)}
          items={[
            { value: "plan", label: "Plan" },
            { value: "uebungen", label: "Übungen" },
            { value: "ranking", label: "Ranking" },
            { value: "umgebungen", label: "Orte" },
            { value: "verlauf", label: "Verlauf" },
          ]}
        />
      </div>

      {/* PLAN TAB */}
      {subTab === "plan" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {state.plans.map((plan) => (
                <Button
                  key={plan.id}
                  size="sm"
                  variant={plan.id === activePlan?.id ? "prominent" : "bordered"}
                  onClick={() => onSetActivePlan(plan.id)}
                >
                  {plan.name}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {onGenerateAiPlan && (
                <Button
                  size="sm"
                  variant="bordered"
                  isLoading={generatingAiPlan}
                  onClick={onGenerateAiPlan}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Plan mit KI erstellen
                </Button>
              )}
              <Button size="sm" variant="bordered" onClick={() => setShowPlanBuilder((v) => !v)}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Neuer Wochenplan
              </Button>
            </div>
          </div>

          {showPlanBuilder && (
            <form
              onSubmit={handleCreatePlan}
              className="form-card p-5 space-y-4"
            >
              <h2 className="text-base font-semibold">Evidenzbasierten Wochenplan erstellen</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="plan-name" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Planname
                  </label>
                  <input
                    id="plan-name"
                    required
                    maxLength={100}
                    value={planName}
                    onChange={(e) => setPlanName(e.target.value)}
                    className="form-input w-full"
                  />
                </div>
                <div>
                  <label htmlFor="plan-goal" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Ziel
                  </label>
                  <select
                    id="plan-goal"
                    value={planGoal}
                    onChange={(e) => setPlanGoal(e.target.value)}
                    className="form-select w-full"
                  >
                    <option value="Muskelaufbau">Muskelaufbau</option>
                    <option value="Kraft">Kraft</option>
                    <option value="Ausdauer">Ausdauer</option>
                    <option value="Gesundheit">Gesundheit & Beweglichkeit</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="plan-exp" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Erfahrung
                  </label>
                  <select
                    id="plan-exp"
                    value={planExp}
                    onChange={(e) => setPlanExp(e.target.value as Difficulty)}
                    className="form-select w-full"
                  >
                    <option value="Einsteiger">Einsteiger</option>
                    <option value="Mittel">Mittel</option>
                    <option value="Fortgeschritten">Fortgeschritten</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="plan-days" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Tage / Woche
                  </label>
                  <select
                    id="plan-days"
                    value={planDays}
                    onChange={(e) => setPlanDays(Number(e.target.value))}
                    className="form-select w-full"
                  >
                    <option value={2}>2 Tage</option>
                    <option value={3}>3 Tage</option>
                    <option value={4}>4 Tage</option>
                    <option value={5}>5 Tage</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="borderless" onClick={() => setShowPlanBuilder(false)}>
                  Abbrechen
                </Button>
                <Button type="submit" variant="prominent">
                  Plan erzeugen
                </Button>
              </div>
            </form>
          )}

          {!activePlan ? (
            <Card variant="default" style={{ padding: "24px" }}>
              <EmptyState>
                <EmptyState.Content>
                  <EmptyState.Icon variant="circle">
                    <Calendar className="h-6 w-6" aria-hidden="true" />
                  </EmptyState.Icon>
                  <EmptyState.Message>
                    <EmptyState.Title>Noch kein Trainingsplan angelegt</EmptyState.Title>
                    <EmptyState.Description>
                      Erstelle deinen ersten Wochenplan passend zu deiner Ausrüstung und deinem Ziel.
                    </EmptyState.Description>
                  </EmptyState.Message>
                  <EmptyState.Actions>
                    <Button variant="prominent" onClick={() => setShowPlanBuilder(true)}>
                      Ersten Plan erstellen
                    </Button>
                  </EmptyState.Actions>
                </EmptyState.Content>
              </EmptyState>
            </Card>
          ) : (
            <div className="space-y-4">
              <Card variant="default" style={{ padding: "20px" }}>
                <h2 className="text-lg font-semibold text-[var(--form-ink-primary)]">{activePlan.name}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--form-ink-secondary)]">
                  {activePlan.rationale}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--form-ink-tertiary)]">
                  <span>Ziel: {activePlan.goal} · Niveau: {activePlan.experience}</span>
                  {activePlan.selectedStudyIds && activePlan.selectedStudyIds.length > 0 && (
                    <span>
                      · Studien:{" "}
                      {activePlan.selectedStudyIds
                        .map((id) => STUDY_BY_ID.get(id)?.shortTitle.split("·")[0].trim())
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </div>
              </Card>

              {/* Day Selector Strip for focused day view */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs text-[var(--form-ink-secondary)]">
                  <span>Tagesfokus wählen:</span>
                  <button
                    type="button"
                    onClick={() => setShowAllDays(!showAllDays)}
                    className="font-medium text-[var(--form-accent)] hover:underline"
                  >
                    {showAllDays ? "Zurück zur Tagesansicht" : "Alle 7 Tage anzeigen"}
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((short, idx) => {
                    const dayData = activePlan.days.find((d) => d.dayIndex === idx);
                    const isSelected = selectedDayIndex === idx && !showAllDays;
                    return (
                      <button
                        key={short}
                        type="button"
                        onClick={() => {
                          setSelectedDayIndex(idx);
                          setShowAllDays(false);
                        }}
                        className={`flex min-h-[58px] flex-col items-center justify-center rounded-xl p-1 text-center transition-all ${
                          isSelected
                            ? "border-2 border-[var(--form-accent)] bg-[var(--form-accent)]/15 text-[var(--form-ink-primary)] font-semibold shadow-sm"
                            : "border border-[var(--form-border)] bg-[var(--form-surface-2)] text-[var(--form-ink-secondary)] hover:text-[var(--form-ink-primary)]"
                        }`}
                      >
                        <span className="text-[11px] uppercase tracking-wide">{short}</span>
                        <span className="mt-0.5 truncate text-[10px] text-[var(--form-ink-tertiary)] max-w-full">
                          {dayData ? (dayData.isRestDay ? "Ruhe" : dayData.focus.split(" ")[0]) : "Frei"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Single Day Focused View (Reduces Cognitive Clutter) */}
              {!showAllDays && (() => {
                const currentDay =
                  activePlan.days.find((d) => d.dayIndex === selectedDayIndex) ||
                  activePlan.days[0];
                if (!currentDay) return null;

                return (
                  <Card variant="default" style={{ padding: "24px" }}>
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div>
                        <div className="text-xs text-[var(--form-ink-tertiary)]">
                          {currentDay.label}
                          {!currentDay.isRestDay ? ` · ca. ${currentDay.estimatedMinutes} Min.` : ""}
                        </div>
                        <h3 className="mt-1 text-xl font-semibold text-[var(--form-ink-primary)]">
                          {currentDay.focus}
                        </h3>
                      </div>
                      {!currentDay.isRestDay && (
                        <Button
                          size="md"
                          variant="prominent"
                          onClick={() => onStartWorkout(currentDay)}
                        >
                          <Play className="h-4 w-4" aria-hidden="true" />
                          Diese Einheit starten
                        </Button>
                      )}
                    </div>

                    {currentDay.isRestDay ? (
                      <div className="mt-4 rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] p-4 text-sm text-[var(--form-ink-secondary)]">
                        Geplante Regeneration für diesen Tag. Leichte Mobilität oder ein Spaziergang reichen vollkommen aus.
                      </div>
                    ) : (
                      <ul className="mt-4 divide-y divide-[var(--form-border)] text-sm">
                        {currentDay.exercises.map((slot) => {
                          const ex = EXERCISE_BY_ID.get(slot.exerciseId);
                          const slotKey = `${currentDay.id}-${slot.exerciseId}`;
                          const isPreviewOpen = previewSlotKey === slotKey && Boolean(ex);
                          return (
                            <li key={slotKey} className="py-3 space-y-2.5">
                              <div className="flex items-start justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() => ex && setSelectedExercise(ex)}
                                  className="min-w-0 flex-1 text-left group"
                                  title="Details & Technik ansehen"
                                >
                                  <div className="font-semibold text-[var(--form-ink-primary)] group-hover:underline">
                                    {ex?.name || slot.exerciseId}
                                  </div>
                                  <div className="mt-0.5 text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                                    {slot.sets} Sätze × {slot.reps} · {slot.rir} · {slot.restSec}s Pause
                                    {ex ? ` · ${ex.primaryMuscle}` : ""}
                                    {slot.swappedFromId ? " · angepasst" : ""}
                                  </div>
                                  {slot.techniqueCue && (
                                    <div className="mt-0.5 text-xs text-[var(--form-ink-secondary)]">
                                      Tipp: {slot.techniqueCue}
                                    </div>
                                  )}
                                </button>
                                {ex && (
                                  <div className="flex shrink-0 items-center gap-2">
                                    <Button
                                      size="sm"
                                      variant={isPreviewOpen ? "prominent" : "bordered"}
                                      aria-expanded={isPreviewOpen}
                                      onClick={() =>
                                        setPreviewSlotKey((prev) => (prev === slotKey ? null : slotKey))
                                      }
                                    >
                                      <Play className="h-3 w-3" aria-hidden="true" />
                                      <span>Live</span>
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="borderless"
                                      onClick={() => setSelectedExercise(ex)}
                                    >
                                      <BookOpen className="h-3 w-3" aria-hidden="true" />
                                      <span>Details</span>
                                    </Button>
                                  </div>
                                )}
                              </div>
                              {isPreviewOpen && ex && <LiveExercisePlayer exercise={ex} compact />}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    <div className="mt-5 border-t border-[var(--form-border)] pt-4 text-center">
                      <button
                        type="button"
                        onClick={() => setShowAllDays(true)}
                        className="inline-flex items-center gap-1 text-xs text-[var(--form-ink-secondary)] hover:text-[var(--form-ink-primary)]"
                      >
                        Alle 7 Tage als Gesamtübersicht anzeigen <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </Card>
                );
              })()}

              {/* Full 7 Days Grid (Shown when user explicitly requests week overview) */}
              {showAllDays && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--form-ink-secondary)]">
                    <span>Wochenübersicht ({activePlan.days.length} Tage)</span>
                    <button
                      type="button"
                      onClick={() => setShowAllDays(false)}
                      className="text-[var(--form-accent)] hover:underline"
                    >
                      Zurück zur Einzeltags-Ansicht
                    </button>
                  </div>
                  <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
                    {activePlan.days.map((day) => (
                      <Card key={day.id} variant="default" style={{ padding: "20px" }}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-xs text-[var(--form-ink-tertiary)]">
                              {day.label}
                              {!day.isRestDay ? ` · ca. ${day.estimatedMinutes} Min.` : ""}
                            </div>
                            <h3 className="text-base font-semibold text-[var(--form-ink-primary)]">
                              {day.focus}
                            </h3>
                          </div>
                          {!day.isRestDay && (
                            <Button size="sm" variant="bordered" onClick={() => onStartWorkout(day)}>
                              Starten
                            </Button>
                          )}
                        </div>

                        {day.isRestDay ? (
                          <p className="mt-3 text-xs text-[var(--form-ink-secondary)]">
                            Geplante Regeneration – Spaziergang oder leichte Mobilität optional.
                          </p>
                        ) : (
                          <ul className="mt-3 divide-y divide-[var(--form-border)] text-sm">
                            {day.exercises.map((slot) => {
                              const ex = EXERCISE_BY_ID.get(slot.exerciseId);
                              const slotKey = `${day.id}-${slot.exerciseId}`;
                              const isPreviewOpen = previewSlotKey === slotKey && Boolean(ex);
                              return (
                                <li key={slotKey} className="py-2.5 space-y-2.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => ex && setSelectedExercise(ex)}
                                      className="min-w-0 flex-1 text-left group"
                                    >
                                      <div className="font-medium text-[var(--form-ink-primary)] group-hover:underline">
                                        {ex?.name || slot.exerciseId}
                                      </div>
                                      <div className="mt-0.5 text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                                        {slot.sets} × {slot.reps} · {slot.rir} · {slot.restSec}s Pause
                                        {ex ? ` · ${ex.primaryMuscle}` : ""}
                                      </div>
                                    </button>
                                    {ex && (
                                      <div className="flex shrink-0 items-center gap-1.5">
                                        <Button
                                          size="sm"
                                          variant={isPreviewOpen ? "prominent" : "bordered"}
                                          onClick={() =>
                                            setPreviewSlotKey((prev) => (prev === slotKey ? null : slotKey))
                                          }
                                        >
                                          <Play className="h-3 w-3" aria-hidden="true" />
                                          <span>Live</span>
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="borderless"
                                          onClick={() => setSelectedExercise(ex)}
                                        >
                                          <BookOpen className="h-3 w-3" aria-hidden="true" />
                                          <span>Details</span>
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                  {isPreviewOpen && ex && <LiveExercisePlayer exercise={ex} compact />}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* EXERCISES TAB (Curated Choice Architecture) */}
      {subTab === "uebungen" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--form-ink-tertiary)]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Übung, Muskelgruppe oder Gerät suchen…"
                aria-label="Übung suchen"
                className="h-11 w-full rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-1)] pl-10 pr-4 text-sm text-[var(--form-ink-primary)] outline-none focus:ring-2 focus:ring-[var(--form-accent)]"
              />
            </div>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value as Difficulty | "Alle")}
              aria-label="Schwierigkeit filtern"
              className="form-select sm:w-44"
            >
              <option value="Alle">Alle Niveaus</option>
              <option value="Einsteiger">Einsteiger</option>
              <option value="Mittel">Mittel</option>
              <option value="Fortgeschritten">Fortgeschritten</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            {MUSCLE_FILTERS.map((group) => (
              <Button
                key={group}
                size="sm"
                variant={muscleFilter === group ? "prominent" : "bordered"}
                onClick={() => setMuscleFilter(group)}
              >
                {group}
              </Button>
            ))}
          </div>

          {/* Curated view when no filter is active and showAllCatalog is false */}
          {!searchQuery && muscleFilter === "Alle" && difficultyFilter === "Alle" && !showAllCatalog ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[var(--form-ink-primary)]">
                    Empfohlene Basisübungen
                  </h3>
                  <p className="text-xs text-[var(--form-ink-secondary)]">
                    Die 6 effektivsten Verbundübungen für deine aktive Umgebung ({activeEnv?.name || "Fitnessstudio"}).
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="bordered"
                  onClick={() => setShowAllCatalog(true)}
                >
                  Alle {EXERCISE_LIBRARY.length} Übungen
                </Button>
              </div>

              <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 lg:grid-cols-3">
                {recommendedBaseExercises.map((ex) => {
                  const isInlineOpen = previewCatalogId === ex.id;
                  return (
                    <Card key={ex.id} variant="default" style={{ padding: "20px" }}>
                      <div className="flex flex-col gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedExercise(ex)}
                          className="text-left group"
                        >
                          <div className="text-xs text-[var(--form-ink-tertiary)]">
                            {ex.primaryMuscle} · {ex.trainingType} · {ex.difficulty}
                          </div>
                          <h4 className="mt-1 text-base font-semibold text-[var(--form-ink-primary)] group-hover:underline">
                            {ex.name}
                          </h4>
                          <p className="mt-1 text-xs text-[var(--form-ink-secondary)]">
                            {ex.equipment.map((eq) => EQUIPMENT_LABELS[eq]).join(", ")}
                          </p>
                        </button>

                        {isInlineOpen && <LiveExercisePlayer exercise={ex} compact />}

                        <div className="flex items-center justify-between border-t border-[var(--form-border)] pt-3">
                          <span className="text-[11px] text-[var(--form-ink-tertiary)] truncate">
                            {ex.evidence.quality === "Hoch" ? "Hohe" : `${ex.evidence.quality}e`} Evidenz
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant={isInlineOpen ? "prominent" : "bordered"}
                              onClick={() =>
                                setPreviewCatalogId((prev) => (prev === ex.id ? null : ex.id))
                              }
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>{isInlineOpen ? "Ausblenden" : "Live"}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="borderless"
                              onClick={() => setSelectedExercise(ex)}
                            >
                              <BookOpen className="h-3 w-3" aria-hidden="true" />
                              <span>Details</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>

              <Card variant="default" style={{ padding: "20px" }}>
                <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-left">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--form-ink-primary)]">
                      Vollständige wissenschaftliche Übungsbibliothek
                    </h4>
                    <p className="text-xs text-[var(--form-ink-secondary)]">
                      Durchsuche alle {EXERCISE_LIBRARY.length} evidenzbasierten Übungen sortiert nach Muskelgruppen und Geräten.
                    </p>
                  </div>
                  <Button
                    variant="prominent"
                    size="sm"
                    onClick={() => setShowAllCatalog(true)}
                  >
                    Bibliothek aufklappen
                  </Button>
                </div>
              </Card>
            </div>
          ) : filteredExercises.length === 0 ? (
            <Card variant="default" style={{ padding: "24px" }}>
              <EmptyState>
                <EmptyState.Content>
                  <EmptyState.Icon variant="circle">
                    <Dumbbell className="h-6 w-6" aria-hidden="true" />
                  </EmptyState.Icon>
                  <EmptyState.Message>
                    <EmptyState.Title>Keine passende Übung gefunden</EmptyState.Title>
                    <EmptyState.Description>
                      Passe Suchbegriff oder Filter an, um alle kuratierten Übungen zu sehen.
                    </EmptyState.Description>
                  </EmptyState.Message>
                  <EmptyState.Actions>
                    <Button
                      variant="bordered"
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setMuscleFilter("Alle");
                        setDifficultyFilter("Alle");
                      }}
                    >
                      Filter zurücksetzen
                    </Button>
                  </EmptyState.Actions>
                </EmptyState.Content>
              </EmptyState>
            </Card>
          ) : (
            <div className="space-y-3">
              {showAllCatalog && !searchQuery && muscleFilter === "Alle" && (
                <div className="flex justify-between items-center text-xs text-[var(--form-ink-secondary)]">
                  <span>Gesamte Bibliothek ({filteredExercises.length} Übungen)</span>
                  <button
                    type="button"
                    onClick={() => setShowAllCatalog(false)}
                    className="text-[var(--form-accent)] hover:underline"
                  >
                    Nur Basisübungen anzeigen
                  </button>
                </div>
              )}
              <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredExercises.map((ex) => {
                  const isInlineOpen = previewCatalogId === ex.id;
                  return (
                    <Card key={ex.id} variant="default" style={{ padding: "20px" }}>
                      <div className="flex flex-col gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedExercise(ex)}
                          className="text-left group"
                        >
                          <div className="text-xs text-[var(--form-ink-tertiary)]">
                            {ex.primaryMuscle} · {ex.trainingType} · {ex.difficulty}
                          </div>
                          <h3 className="mt-1 text-base font-semibold text-[var(--form-ink-primary)] group-hover:underline">
                            {ex.name}
                          </h3>
                          <p className="mt-1.5 text-xs text-[var(--form-ink-secondary)]">
                            {ex.equipment.map((eq) => EQUIPMENT_LABELS[eq]).join(", ")} · {ex.defaultSets} ×{" "}
                            {ex.defaultReps}
                          </p>
                        </button>

                        {isInlineOpen && <LiveExercisePlayer exercise={ex} compact />}

                        <div className="space-y-2.5 border-t border-[var(--form-border)] pt-3">
                          <div className="text-[11px] text-[var(--form-ink-tertiary)]">
                            {ex.evidenceType}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant={isInlineOpen ? "prominent" : "bordered"}
                              aria-expanded={isInlineOpen}
                              onClick={() =>
                                setPreviewCatalogId((prev) => (prev === ex.id ? null : ex.id))
                              }
                            >
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isInlineOpen ? "Ausblenden" : "Live ansehen"}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="borderless"
                              onClick={() => setSelectedExercise(ex)}
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Details</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SCIENTIFIC RANKING TAB */}
      {subTab === "ranking" && (
        <HypertrophyRankingPanel
          profile={state.profile}
          onSelectExercise={(ex) => setSelectedExercise(ex)}
        />
      )}

      {/* ENVIRONMENTS TAB */}
      {subTab === "umgebungen" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-2xl text-sm text-[var(--form-ink-secondary)]">
              Beim Wechsel der Umgebung wird dein aktiver Plan als neue Kopie angepasst – dein Originalplan bleibt erhalten.
            </p>
            <Button size="sm" variant="bordered" onClick={() => setShowEnvForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Umgebung anlegen
            </Button>
          </div>

          {showEnvForm && (
            <form
              onSubmit={handleCreateEnv}
              className="form-card p-5 space-y-4"
            >
              <h2 className="text-base font-semibold">Neue Trainingsumgebung</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="env-name" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Name
                  </label>
                  <input
                    id="env-name"
                    required
                    maxLength={80}
                    value={envName}
                    onChange={(e) => setEnvName(e.target.value)}
                    placeholder="z. B. Hotelzimmer oder Keller"
                    className="form-input w-full"
                  />
                </div>
                <div>
                  <label htmlFor="env-dur" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Dauer pro Einheit (Min.)
                  </label>
                  <input
                    id="env-dur"
                    type="number"
                    min={15}
                    max={180}
                    value={envDuration}
                    onChange={(e) => setEnvDuration(Number(e.target.value))}
                    className="form-input w-full tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="env-days" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Tage / Woche
                  </label>
                  <input
                    id="env-days"
                    type="number"
                    min={1}
                    max={7}
                    value={envDays}
                    onChange={(e) => setEnvDays(Number(e.target.value))}
                    className="form-input w-full tabular-nums"
                  />
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs text-[var(--form-ink-secondary)]">Verfügbare Ausrüstung</div>
                <div className="flex flex-wrap gap-2">
                  {ALL_EQUIPMENT.map((eq) => {
                    const checked = envEquip.includes(eq);
                    return (
                      <Button
                        key={eq}
                        type="button"
                        size="sm"
                        variant={checked ? "prominent" : "bordered"}
                        onClick={() =>
                          setEnvEquip((prev) =>
                            prev.includes(eq) ? prev.filter((item) => item !== eq) : [...prev, eq]
                          )
                        }
                      >
                        {EQUIPMENT_LABELS[eq]}
                      </Button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="borderless" onClick={() => setShowEnvForm(false)}>
                  Abbrechen
                </Button>
                <Button type="submit" variant="prominent">
                  Speichern
                </Button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3">
            {state.environments.map((env) => {
              const isCurrent = env.id === activeEnv?.id;
              return (
                <Card
                  key={env.id}
                  variant="default"
                  style={{
                    padding: "20px",
                    height: "100%",
                    borderColor: isCurrent ? "var(--form-accent)" : undefined,
                  }}
                >
                  <div className="flex h-full flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                            {env.durationMinutes} Min. · {env.daysPerWeek}× / Woche
                          </div>
                          <h3 className="mt-1 text-base font-semibold text-[var(--form-ink-primary)]">{env.name}</h3>
                        </div>
                        {state.environments.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Umgebung ${env.name} löschen`}
                            onClick={() => onDeleteEnvironment(env.id)}
                            className="p-2 text-[var(--form-ink-tertiary)] hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                        {env.equipment.map((eq) => EQUIPMENT_LABELS[eq]).join(", ")}
                      </p>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--form-border)] pt-3">
                      {isCurrent ? (
                        <span className="text-xs font-medium text-[var(--form-accent)]">
                          Aktive Umgebung
                        </span>
                      ) : (
                        <Button size="sm" variant="bordered" onClick={() => handleAdaptToEnv(env)}>
                          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                          Wechseln & Plan anpassen
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {subTab === "verlauf" && (
        <div className="space-y-3">
          {state.workouts.length === 0 ? (
            <Card variant="default" style={{ padding: "24px" }}>
              <EmptyState>
                <EmptyState.Content>
                  <EmptyState.Icon variant="circle">
                    <Dumbbell className="h-6 w-6" aria-hidden="true" />
                  </EmptyState.Icon>
                  <EmptyState.Message>
                    <EmptyState.Title>Noch keine Einheiten protokolliert</EmptyState.Title>
                    <EmptyState.Description>
                      Starte dein erstes Workout, um deinen Verlauf, Progressionen und Muskelvolumen aufzubauen.
                    </EmptyState.Description>
                  </EmptyState.Message>
                  <EmptyState.Actions>
                    <Button variant="prominent" size="sm" onClick={() => onStartWorkout()}>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Freie Einheit starten
                    </Button>
                  </EmptyState.Actions>
                </EmptyState.Content>
              </EmptyState>
            </Card>
          ) : (
            <>
              {state.workouts.slice(0, visibleHistoryCount).map((w) => {
                const metrics = buildWorkoutAnalysisMetrics(w, state.workouts, state.profile);
                return (
                  <Card key={w.id} variant="default" style={{ padding: "20px" }}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                          {w.dateKey} · {Math.round(w.durationSeconds / 60)} Min. · {w.totalSets} Sätze
                          {w.totalVolumeKg > 0 ? ` · ${formatWeight(w.totalVolumeKg, state.profile.unitSystem)}` : ""}
                          {metrics.volumeDeltaPct !== null
                            ? ` (${metrics.volumeDeltaPct > 0 ? "+" : ""}${metrics.volumeDeltaPct} % vs. Vor-Einheit)`
                            : ""}
                        </div>
                        <h3 className="mt-0.5 text-base font-semibold text-[var(--form-ink-primary)]">{w.title}</h3>
                        {metrics.muscleDistribution.length > 0 && (
                          <p className="mt-1 text-[11px] text-[var(--form-ink-secondary)]">
                            Sätze nach Muskel:{" "}
                            {metrics.muscleDistribution.map((m) => `${m.muscle} (${m.sets})`).join(" · ")}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="bordered"
                          isLoading={analyzingWorkoutId === w.id}
                          onClick={() => void onAnalyzeWorkout(w)}
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Daten auswerten
                        </Button>
                        <button
                          type="button"
                          aria-label={`Workout ${w.title} vom ${w.dateKey} löschen`}
                          onClick={() => onDeleteWorkout(w.id)}
                          className="p-2 text-[var(--form-ink-tertiary)] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    {w.aiAnalysis && (
                      <div className="mt-3 rounded-xl bg-[var(--form-surface-2)]/80 p-3.5 text-xs leading-relaxed text-[var(--form-ink-secondary)] whitespace-pre-line">
                        {w.aiAnalysis}
                      </div>
                    )}
                  </Card>
                );
              })}

              {state.workouts.length > visibleHistoryCount && (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="bordered"
                    size="sm"
                    onClick={() => setVisibleHistoryCount((prev) => prev + 10)}
                  >
                    Ältere Einheiten anzeigen ({state.workouts.length - visibleHistoryCount} weitere)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Full 9-Part Exercise Detail Modal */}
      {selectedExercise && (
        <ExerciseDetailModal
          exercise={selectedExercise}
          onClose={() => setSelectedExercise(null)}
        />
      )}
    </div>
  );
}
