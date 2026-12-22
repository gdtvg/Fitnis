import { useState } from "react";
import { Button, Card, ProgressCircle, Separator } from "@lenso/ui";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Droplets,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { AppState, MainTab, PlanDay } from "@/src/types/fitness";
import {
  calculateStreakDays,
  formatWeight,
  getDateKeyInTimezone,
  shiftDateKey,
} from "@/src/lib/fitness-math";
import { getLeagueForXp } from "@/src/lib/science-and-xp";

interface TodayViewProps {
  state: AppState;
  isDemo: boolean;
  onStartWorkout: (day?: PlanDay) => void;
  onResumeWorkout: () => void;
  onToggleTask: (taskId: string) => void;
  onMarkRestDay: (dateKey: string) => void;
  onNavigate: (tab: MainTab) => void;
}

export function TodayView({
  state,
  isDemo,
  onStartWorkout,
  onResumeWorkout,
  onToggleTask,
  onMarkRestDay,
  onNavigate,
}: TodayViewProps) {
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [showScienceDetails, setShowScienceDetails] = useState(false);

  const todayKey = getDateKeyInTimezone(new Date(), state.profile.timezone);
  const currentYear = Number(todayKey.slice(0, 4));
  const nowDate = new Date();
  const jsDay = nowDate.getDay(); // 0 = Sun
  const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;

  const formattedDate = new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: state.profile.timezone,
  }).format(nowDate);

  const activePlan =
    state.plans.find((p) => p.id === state.profile.activePlanId) ||
    state.plans.find((p) => p.isActive) ||
    state.plans[0];

  const todayPlanDay = activePlan?.days.find((d) => d.dayIndex === mondayOffset);
  const isRestToday = state.restDayKeys.includes(todayKey) || todayPlanDay?.isRestDay;

  const workoutDates = state.workouts
    .filter((w) => w.status === "completed")
    .map((w) => w.dateKey);
  const workoutDateSet = new Set(workoutDates);

  const streak = calculateStreakDays(workoutDates, state.restDayKeys, todayKey);
  const workoutsThisYear = state.workouts.filter(
    (w) => w.status === "completed" && w.dateKey.startsWith(`${currentYear}-`)
  ).length;
  const yearPct = Math.min(
    100,
    Math.round((workoutsThisYear / Math.max(1, state.profile.annualWorkoutGoal)) * 100)
  );

  // Current Monday..Sunday week strip
  const weekLabels = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const weekDays = weekLabels.map((short, idx) => {
    const dk = shiftDateKey(todayKey, idx - mondayOffset);
    const done = workoutDateSet.has(dk);
    const rest = state.restDayKeys.includes(dk);
    const planned = activePlan?.days.find((d) => d.dayIndex === idx && !d.isRestDay);
    return {
      short,
      dk,
      dayNum: Number(dk.slice(8, 10)),
      done,
      rest,
      planned: Boolean(planned),
      isToday: dk === todayKey,
    };
  });

  const todayProtein = state.nutritionLogs
    .filter((n) => n.dateKey === todayKey)
    .reduce((sum, n) => sum + n.proteinGrams, 0);
  const todayWaterMl = state.hydrationLogs
    .filter((h) => h.dateKey === todayKey)
    .reduce((sum, h) => sum + h.amountMl, 0);

  const lastWorkout = state.workouts[0];
  const weekDoneCount = weekDays.filter((w) => w.done).length;
  const weekPlannedCount = weekDays.filter((w) => w.planned).length;
  const activeEnv = state.environments.find((e) => e.id === state.profile.activeEnvironmentId);
  const leagueInfo = getLeagueForXp(state.profile.xp);

  const firstName = state.profile.displayName.split(" ")[0] || "du";

  // Daily tasks breakdown
  const completedTasksCount = state.dailyTasks.filter((t) => t.completed).length;
  const nextOpenTask = state.dailyTasks.find((t) => !t.completed) || state.dailyTasks[0];

  const experienceTier = state.profile.experienceLevel || "Mittel";

  return (
    <div className="space-y-6">
      {/* Header: Greeting, Date & League badge */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-sm text-[var(--form-ink-secondary)]">
            {formattedDate}
            {isDemo ? " · Demo-Modus" : ""}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--form-ink-primary)] sm:text-4xl">
            Hallo, {firstName}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("profil")}
          className="shrink-0 text-right tabular-nums transition-opacity hover:opacity-80"
          title="Zum Profil & Rangliste"
        >
          <div className="flex items-center justify-end gap-1 text-xs text-[var(--form-ink-tertiary)]">
            <Trophy className="h-3 w-3" style={{ color: `var(--league-${leagueInfo.league.id})` }} />
            <span className="font-medium" style={{ color: `var(--league-${leagueInfo.league.id})` }}>
              {leagueInfo.league.label}
            </span>
            {" · Liga"}
          </div>
          <div className="text-lg font-semibold text-[var(--form-ink-primary)]">
            {state.profile.xp.toLocaleString("de-DE")} XP
          </div>
        </button>
      </div>

      {/* Primary Focus Card: Clear single action for today */}
      <Card variant="default" style={{ padding: "24px" }}>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[var(--form-ink-tertiary)]">
              <span>Heute</span>
              <span>·</span>
              <span>{activeEnv?.name || "Fitnessstudio"}</span>
              {activePlan && (
                <>
                  <span>·</span>
                  <span className="text-[var(--form-accent)] font-semibold">{activePlan.name}</span>
                </>
              )}
            </div>

            <h2 className="text-2xl font-semibold tracking-tight text-[var(--form-ink-primary)]">
              {state.activeWorkout
                ? `Laufend: ${state.activeWorkout.title}`
                : isRestToday
                  ? "Erholungstag eingeplant"
                  : todayPlanDay?.focus || activePlan?.name || "Freies Ganzkörper-Training"}
            </h2>

            <p className="max-w-xl text-sm leading-relaxed text-[var(--form-ink-secondary)]">
              {state.activeWorkout
                ? "Deine aktuelle Trainingseinheit ist lokal gesichert. Du kannst sie jederzeit direkt weiterführen."
                : isRestToday
                  ? "Aktive Erholung fördert den Muskelaufbau und zählt für deine Konstanz-Serie. Leichtes Gehen oder Mobilität sind heute ideal."
                  : todayPlanDay
                    ? `${todayPlanDay.exercises.length} Übungen · ca. ${todayPlanDay.estimatedMinutes} Minuten · Voreingestellt nach deinem Hypertrophie-Plan.`
                    : "Starte deine geplante Trainingseinheit oder wähle im Trainingsbereich eine neue Einheit."}
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:items-center">
            {state.activeWorkout ? (
              <Button variant="prominent" size="lg" onClick={onResumeWorkout}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Fortsetzen
              </Button>
            ) : (
              <Button
                variant="prominent"
                size="lg"
                onClick={() => onStartWorkout(todayPlanDay && !todayPlanDay.isRestDay ? todayPlanDay : undefined)}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Training starten
              </Button>
            )}
            {!state.activeWorkout && !isRestToday && (
              <Button
                variant="bordered"
                size="lg"
                onClick={() => onMarkRestDay(todayKey)}
              >
                Als Ruhetag markieren
              </Button>
            )}
          </div>
        </div>

        {/* Compact Week rhythm strip */}
        <Separator style={{ marginTop: "24px", marginBottom: "18px" }} />
        <div>
          <div className="mb-3 flex items-center justify-between text-xs text-[var(--form-ink-secondary)]">
            <span className="font-medium text-[var(--form-ink-primary)]">Wochenrhythmus</span>
            <span className="tabular-nums">
              {weekDoneCount} / {Math.max(weekPlannedCount, 3)} Einheiten · {streak} Tage Serie
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map((day) => (
              <div
                key={day.dk}
                className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border text-center transition-colors ${
                  day.done
                    ? "border-[var(--form-accent)]/40 bg-[var(--form-accent)]/12 text-[var(--form-ink-primary)]"
                    : day.isToday
                      ? "border-[var(--form-ink-primary)]/35 bg-[var(--form-surface-2)] text-[var(--form-ink-primary)] shadow-sm"
                      : "border-transparent bg-[var(--form-surface-2)]/65 text-[var(--form-ink-secondary)]"
                }`}
              >
                <span className="text-[11px] font-medium">{day.short}</span>
                <span className="mt-0.5 text-sm font-semibold tabular-nums">{day.dayNum}</span>
                <span className="mt-1 h-2 text-[10px] leading-none text-[var(--form-ink-tertiary)]">
                  {day.done ? "✓" : day.rest ? "Ruhe" : day.planned ? "Plan" : ""}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Unified Tagesüberblick (Consolidates 3 competing cards into one peaceful, well-ordered panel) */}
      <Card variant="default" style={{ padding: "20px" }}>
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold tracking-tight text-[var(--form-ink-primary)]">
              Tagesüberblick & Status
            </h3>
            <span className="text-xs text-[var(--form-ink-tertiary)]">
              {experienceTier === "Einsteiger" ? "Fokus-Modus aktiv" : "Übersicht"}
            </span>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[var(--form-border)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {/* 1. Jahresfortschritt */}
            <div className="flex items-center justify-between gap-4 py-3 sm:py-0 sm:pr-4">
              <div>
                <div className="text-xs text-[var(--form-ink-tertiary)]">Jahresziel {currentYear}</div>
                <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-[var(--form-ink-primary)]">
                  {workoutsThisYear}{" "}
                  <span className="text-sm font-normal text-[var(--form-ink-secondary)]">
                    / {state.profile.annualWorkoutGoal}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("fortschritt")}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--form-accent)] hover:underline"
                >
                  Statistiken <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <div className="relative inline-flex shrink-0 items-center justify-center">
                <ProgressCircle value={yearPct} size="md" aria-label={`Jahresfortschritt ${yearPct} Prozent`}>
                  <ProgressCircle.Track>
                    <ProgressCircle.TrackCircle />
                    <ProgressCircle.FillCircle />
                  </ProgressCircle.Track>
                </ProgressCircle>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums text-[var(--form-ink-primary)]"
                >
                  {yearPct}%
                </span>
              </div>
            </div>

            {/* 2. Ernährung & Hydration */}
            <div className="flex flex-col justify-between py-3 sm:py-0 sm:px-4">
              <div>
                <div className="text-xs text-[var(--form-ink-tertiary)]">Ernährung & Hydration</div>
                <div className="mt-1 flex items-baseline gap-3 tabular-nums">
                  <div>
                    <span className="text-2xl font-semibold text-[var(--form-ink-primary)]">
                      {Math.round(todayProtein)}
                    </span>
                    <span className="text-xs text-[var(--form-ink-secondary)]">
                      {" "}/ {state.profile.proteinGoalGrams} g
                    </span>
                  </div>
                  <span className="text-[var(--form-ink-tertiary)]">·</span>
                  <div>
                    <span className="text-2xl font-semibold text-[var(--form-ink-primary)]">
                      {(todayWaterMl / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })}
                    </span>
                    <span className="text-xs text-[var(--form-ink-secondary)]">
                      {" "}/ {(state.profile.hydrationGoalMl / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} L
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigate("ernaehrung")}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--form-accent)] hover:underline"
              >
                Tracking öffnen <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>

            {/* 3. Letzte Einheit */}
            <div className="flex flex-col justify-between py-3 sm:py-0 sm:pl-4">
              <div>
                <div className="text-xs text-[var(--form-ink-tertiary)]">Letzte Aktivität</div>
                {lastWorkout ? (
                  <div className="mt-1">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--form-ink-primary)] truncate">
                      <Dumbbell className="h-3.5 w-3.5 shrink-0 text-[var(--form-accent)]" aria-hidden="true" />
                      <span className="truncate">{lastWorkout.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--form-ink-secondary)] tabular-nums truncate">
                      {lastWorkout.dateKey} · {Math.round(lastWorkout.durationSeconds / 60)} Min.
                      {lastWorkout.totalVolumeKg > 0 ? ` · ${formatWeight(lastWorkout.totalVolumeKg, state.profile.unitSystem)}` : ""}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-[var(--form-ink-secondary)]">Noch kein Training abgeschlossen.</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onNavigate("training")}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--form-accent)] hover:underline"
              >
                Trainingsbereich <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Focus & Progressive Disclosure Row: Single Next Task + Calm Coach Insights */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Next Task Card with Progressive Disclosure for full checklist */}
        <Card variant="default" style={{ padding: "20px" }}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--form-ink-primary)]">
              {showAllTasks ? "Tagesaufgaben" : "Nächste Tagesaufgabe"}
            </h3>
            <span className="text-xs tabular-nums text-[var(--form-ink-tertiary)]">
              {completedTasksCount} von {state.dailyTasks.length} erledigt
            </span>
          </div>

          {!showAllTasks && nextOpenTask ? (
            <div className="mt-3 flex min-h-[52px] items-center justify-between rounded-xl bg-[var(--form-surface-2)] p-3">
              <button
                type="button"
                onClick={() => onToggleTask(nextOpenTask.id)}
                className="flex items-center gap-3 text-left transition-opacity hover:opacity-85"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    nextOpenTask.completed
                      ? "border-[var(--form-accent)] bg-[var(--form-accent)] text-white"
                      : "border-[var(--form-border)] bg-transparent"
                  }`}
                >
                  {nextOpenTask.completed && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                </span>
                <span
                  className={`text-sm font-medium ${
                    nextOpenTask.completed
                      ? "line-through text-[var(--form-ink-tertiary)]"
                      : "text-[var(--form-ink-primary)]"
                  }`}
                >
                  {nextOpenTask.title}
                </span>
              </button>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-[var(--form-accent)]">
                +{nextOpenTask.xpReward} XP
              </span>
            </div>
          ) : null}

          {showAllTasks && (
            <div className="mt-3 divide-y divide-[var(--form-border)]">
              {state.dailyTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 py-2 text-left transition-opacity hover:opacity-85"
                >
                  <span className="flex items-center gap-3 text-sm">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.completed
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)] text-white"
                          : "border-[var(--form-border)] bg-transparent"
                      }`}
                    >
                      {task.completed && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                    <span
                      className={
                        task.completed ? "line-through text-[var(--form-ink-tertiary)]" : "text-[var(--form-ink-primary)]"
                      }
                    >
                      {task.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-[var(--form-ink-tertiary)]">
                    +{task.xpReward} XP
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => setShowAllTasks(!showAllTasks)}
              className="inline-flex items-center gap-1 text-xs text-[var(--form-ink-secondary)] hover:text-[var(--form-ink-primary)]"
            >
              {showAllTasks ? (
                <>
                  Weniger anzeigen <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  Alle {state.dailyTasks.length} Aufgaben anzeigen <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </Card>

        {/* Calm Contextual Coach Card with progressive disclosure for deep explanation */}
        <Card variant="default" style={{ padding: "20px" }}>
          <div className="flex h-full flex-col justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--form-accent)]" />
                <h3 className="text-sm font-semibold text-[var(--form-ink-primary)]">
                  Kontext & Empfehlung für heute
                </h3>
              </div>

              <p className="mt-2 text-sm leading-relaxed text-[var(--form-ink-secondary)]">
                {lastWorkout
                  ? `Letzte Einheit war „${lastWorkout.title}“ (${lastWorkout.dateKey}). Diese Woche sind ${weekDoneCount} von ${Math.max(
                      weekPlannedCount,
                      1
                    )} geplanten Einheiten erledigt${
                      isRestToday ? " – heute ist Erholung sinnvoll eingeplant." : "."
                    }`
                  : "Du hast noch keine Einheit abgeschlossen. Starte ruhig mit einer kurzen Basis-Einheit passend zu deiner Umgebung."}
              </p>

              {showScienceDetails && (
                <div className="mt-3 rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] p-3 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                  <span className="font-semibold text-[var(--form-ink-primary)]">Wissenschaftliche Grundlage:</span>{" "}
                  Hypertrophie-Reize benötigen ca. 48–72 Stunden muskuläre Erholung. Das System passt deine Vorschläge
                  automatisch an abgeschlossene Einheiten und deine gespeicherte Trainingsumgebung ({activeEnv?.name || "Standard"}) an.
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setShowScienceDetails(!showScienceDetails)}
                className="text-xs text-[var(--form-ink-tertiary)] hover:text-[var(--form-ink-primary)]"
              >
                {showScienceDetails ? "Details ausblenden" : "Wissenschaftliche Begründung"}
              </button>
              <button
                type="button"
                onClick={() => onNavigate("profil")}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--form-accent)] hover:underline"
              >
                KI-Coach öffnen <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

