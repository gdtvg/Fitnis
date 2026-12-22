import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, CloseButton } from "@lenso/ui";
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  Check,
  Pause,
  Play,
  Plus,
  Square,
  Timer,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  ExerciseDefinition,
  PersonalRecordEvent,
  UnitSystem,
  WorkoutLog,
  WorkoutSetEntry,
} from "@/src/types/fitness";
import { EXERCISE_LIBRARY } from "@/src/data/exercises";
import { getCatalogExercises } from "@/src/lib/exercise-catalog";
import {
  calculateWorkoutVolumeKg,
  countCompletedSets,
  formatWeight,
} from "@/src/lib/fitness-math";
import {
  buildBestRecordMap,
  calculateEnhancedWorkoutXp,
  detectPersonalRecord,
} from "@/src/lib/science-and-xp";
import {
  buildWorkoutAnalysisMetrics,
  evaluateIntelligentProgression,
} from "@/src/lib/hypertrophy-engine";
import { ExerciseDetailModal } from "@/src/components/ExerciseDetailModal";

interface ActiveWorkoutSheetProps {
  workout: WorkoutLog;
  pastWorkouts: WorkoutLog[];
  streakDays: number;
  unitSystem: UnitSystem;
  prCelebrationsEnabled: boolean;
  onTogglePrCelebrations: (enabled: boolean) => void;
  previousByExercise: Map<string, string>;
  onChange: (updated: WorkoutLog) => void;
  onFinish: (completed: WorkoutLog) => void;
  onDiscard: () => void;
  onMinimize: () => void;
}

export function ActiveWorkoutSheet({
  workout,
  pastWorkouts,
  streakDays,
  unitSystem,
  prCelebrationsEnabled,
  onTogglePrCelebrations,
  previousByExercise,
  onChange,
  onFinish,
  onDiscard,
  onMinimize,
}: ActiveWorkoutSheetProps) {
  const [paused, setPaused] = useState(false);
  const [restLeft, setRestLeft] = useState<number | null>(null);
  const [autoRestSec, setAutoRestSec] = useState(75);
  const [lastUndo, setLastUndo] = useState<WorkoutLog | null>(null);
  const [addExerciseId, setAddExerciseId] = useState(EXERCISE_LIBRARY[0].id);
  const [summary, setSummary] = useState<WorkoutLog | null>(null);
  const [swapExIdx, setSwapExIdx] = useState<number | null>(null);
  const [detailExercise, setDetailExercise] = useState<ExerciseDefinition | null>(null);
  const [collapsedEx, setCollapsedEx] = useState<Record<number, boolean>>({});
  const [showAddExercise, setShowAddExercise] = useState(false);
  const [sessionPrKeys, setSessionPrKeys] = useState<Set<string>>(() => new Set());
  const [activePrBanner, setActivePrBanner] = useState<PersonalRecordEvent | null>(null);
  const [cheerPlaying, setCheerPlaying] = useState(false);
  const cheerAudioRef = useRef<HTMLAudioElement | null>(null);
  const cheerAbortRef = useRef<AbortController | null>(null);

  const baselineBestMap = useMemo(() => buildBestRecordMap(pastWorkouts), [pastWorkouts]);
  const catalog = useMemo(() => getCatalogExercises(), []);

  const stopCheerAudio = () => {
    if (cheerAbortRef.current) {
      cheerAbortRef.current.abort();
      cheerAbortRef.current = null;
    }
    if (cheerAudioRef.current) {
      cheerAudioRef.current.onended = null;
      cheerAudioRef.current.onerror = null;
      cheerAudioRef.current.pause();
      cheerAudioRef.current.currentTime = 0;
      cheerAudioRef.current = null;
    }
    setCheerPlaying(false);
  };

  useEffect(() => {
    return () => stopCheerAudio();
  }, []);

  const playCheerSpeech = async (text: string) => {
    stopCheerAudio();
    const controller = new AbortController();
    cheerAbortRef.current = controller;
    setCheerPlaying(true);
    try {
      const resp = await fetch("/api/gemini/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      const data = await resp.json();
      if (cheerAbortRef.current !== controller) return;
      if (!resp.ok || !data?.audioBase64) {
        stopCheerAudio();
        return;
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      cheerAudioRef.current = audio;
      audio.onended = () => {
        if (cheerAudioRef.current === audio) stopCheerAudio();
      };
      audio.onerror = () => {
        if (cheerAudioRef.current === audio) stopCheerAudio();
      };
      await audio.play();
    } catch {
      if (cheerAbortRef.current === controller) {
        stopCheerAudio();
      }
    }
  };

  useEffect(() => {
    if (paused || summary) return;
    const id = setInterval(() => {
      onChange({ ...workout, durationSeconds: workout.durationSeconds + 1 });
    }, 1000);
    return () => clearInterval(id);
  }, [paused, summary, workout, onChange]);

  useEffect(() => {
    if (restLeft === null || restLeft <= 0) return;
    const id = setTimeout(() => setRestLeft((prev) => (prev && prev > 1 ? prev - 1 : null)), 1000);
    return () => clearTimeout(id);
  }, [restLeft]);

  const mutate = (next: WorkoutLog) => {
    setLastUndo(workout);
    onChange({
      ...next,
      totalSets: countCompletedSets(next.exercises),
      totalVolumeKg: calculateWorkoutVolumeKg(next.exercises),
    });
  };

  const updateSet = (exIdx: number, setIdx: number, patch: Partial<WorkoutSetEntry>) => {
    const targetEx = workout.exercises[exIdx];
    const targetSet = targetEx?.sets[setIdx];
    const nextWeight = patch.weightKg ?? targetSet?.weightKg ?? 0;
    const nextReps = patch.reps ?? targetSet?.reps ?? 0;

    const exercises = workout.exercises.map((ex, i) =>
      i !== exIdx
        ? ex
        : {
            ...ex,
            sets: ex.sets.map((s, j) => (j !== setIdx ? s : { ...s, ...patch })),
          }
    );

    if (patch.done === true && targetEx && !targetEx.isBodyweight && !targetEx.isTimed) {
      setRestLeft(autoRestSec);
      const pr = detectPersonalRecord(
        targetEx.exerciseId,
        targetEx.name,
        nextWeight,
        nextReps,
        baselineBestMap,
        unitSystem
      );
      if (pr) {
        const prKey = `${targetEx.exerciseId}-${Math.round(nextWeight * 10)}-${nextReps}`;
        if (!sessionPrKeys.has(prKey)) {
          setSessionPrKeys((prev) => {
            const next = new Set(prev);
            next.add(prKey);
            return next;
          });
          setActivePrBanner(pr);
          if (prCelebrationsEnabled) {
            void playCheerSpeech(pr.cheerText);
          }
        }
      }
    } else if (patch.done === true) {
      setRestLeft(autoRestSec);
    }

    mutate({ ...workout, exercises });
  };

  const swapExercise = (exIdx: number, newExerciseId: string) => {
    const def = catalog.find((e) => e.id === newExerciseId);
    if (!def) return;
    const exercises = workout.exercises.map((ex, i) =>
      i !== exIdx
        ? ex
        : {
            ...ex,
            exerciseId: def.id,
            name: def.name,
            isBodyweight: def.isBodyweight,
            isTimed: def.isTimed,
          }
    );
    setSwapExIdx(null);
    mutate({ ...workout, exercises });
  };

  const addSet = (exIdx: number) => {
    const exercises = workout.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const last = ex.sets[ex.sets.length - 1];
      return {
        ...ex,
        sets: [
          ...ex.sets,
          {
            id: `set-${Date.now().toString(36)}`,
            reps: last?.reps || 10,
            weightKg: last?.weightKg || 0,
            rir: last?.rir ?? 2,
            done: false,
          },
        ],
      };
    });
    mutate({ ...workout, exercises });
  };

  const addExercise = () => {
    const def = EXERCISE_LIBRARY.find((e) => e.id === addExerciseId);
    if (!def) return;
    mutate({
      ...workout,
      exercises: [
        ...workout.exercises,
        {
          exerciseId: def.id,
          name: def.name,
          isBodyweight: def.isBodyweight,
          isTimed: def.isTimed,
          sets: [
            { id: `set-${Date.now().toString(36)}-1`, reps: 10, weightKg: def.isBodyweight ? 0 : 12, rir: 2, done: false },
            { id: `set-${Date.now().toString(36)}-2`, reps: 10, weightKg: def.isBodyweight ? 0 : 12, rir: 2, done: false },
          ],
        },
      ],
    });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (summary) {
    const prCount = sessionPrKeys.size;
    const xp = calculateEnhancedWorkoutXp({
      totalSets: summary.totalSets,
      durationSeconds: summary.durationSeconds,
      prCount,
      streakDays,
    });
    const sessionMetrics = buildWorkoutAnalysisMetrics(summary, pastWorkouts, { unitSystem });
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
        <div className="w-full max-w-md rounded-[28px] border border-[var(--form-border)] bg-[var(--form-surface-1)] p-6">
          <div className="text-xs text-[var(--form-ink-tertiary)]">Einheit abgeschlossen</div>
          <h2 className="mt-1 text-2xl font-semibold">{summary.title}</h2>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center tabular-nums">
            <div className="rounded-2xl bg-[var(--form-surface-2)] p-3">
              <div className="text-lg font-semibold">{Math.max(1, Math.round(summary.durationSeconds / 60))} m</div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Dauer</div>
            </div>
            <div className="rounded-2xl bg-[var(--form-surface-2)] p-3">
              <div className="text-lg font-semibold">{summary.totalSets}</div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Sätze</div>
            </div>
            <div className="rounded-2xl bg-[var(--form-surface-2)] p-3">
              <div className="text-lg font-semibold">
                {summary.totalVolumeKg > 0 ? formatWeight(summary.totalVolumeKg, unitSystem) : "Körpergew."}
              </div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Volumen</div>
            </div>
          </div>

          {sessionMetrics.muscleDistribution.length > 0 && (
            <div className="mt-3 rounded-2xl bg-[var(--form-surface-2)] p-3 text-xs text-[var(--form-ink-secondary)]">
              <span className="font-semibold text-[var(--form-ink-primary)]">Muskelverteilung: </span>
              {sessionMetrics.muscleDistribution.map((m) => `${m.muscle} (${m.sets})`).join(" · ")}
              {sessionMetrics.volumeDeltaPct !== null && (
                <div className="mt-1 text-[11px] text-[var(--form-ink-tertiary)]">
                  Volumen vs. letzte Einheit: {sessionMetrics.volumeDeltaPct > 0 ? "+" : ""}
                  {sessionMetrics.volumeDeltaPct} %
                </div>
              )}
            </div>
          )}

          <div className="mt-3 rounded-2xl border border-[var(--form-border)] p-3.5 text-xs">
            <div className="font-semibold text-[var(--form-ink-primary)]">XP-Aufschlüsselung: +{xp.total} XP</div>
            <ul className="mt-1.5 space-y-1 text-[var(--form-ink-secondary)]">
              {xp.breakdown.map((b) => (
                <li key={b.label} className="flex justify-between">
                  <span>{b.label}</span>
                  <span className="tabular-nums">+{b.points} XP</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5">
            <Button
              variant="prominent"
              fullWidth
              onClick={() => onFinish({ ...summary, xpEarned: xp.total, prCount })}
            >
              Speichern & schließen
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--form-surface-0)] text-[var(--form-ink-primary)]">
      {/* Header */}
      <header className="pt-safe flex items-center justify-between gap-3 border-b border-[var(--form-border)] bg-[var(--form-surface-1)]/90 px-4 py-3 backdrop-blur-xl">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">{workout.title}</h2>
          <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
            {formatTimer(workout.durationSeconds)} · {countCompletedSets(workout.exercises)} Sätze · Lokal gesichert
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label={prCelebrationsEnabled ? "PR-Sprachlob ausschalten" : "PR-Sprachlob einschalten"}
            aria-pressed={prCelebrationsEnabled}
            title={prCelebrationsEnabled ? "PR-Sprachlob: Ein" : "PR-Sprachlob: Aus"}
            onClick={() => {
              if (prCelebrationsEnabled) stopCheerAudio();
              onTogglePrCelebrations(!prCelebrationsEnabled);
            }}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
              prCelebrationsEnabled
                ? "border-[var(--form-accent)]/50 bg-[var(--form-accent)]/12 text-[var(--form-accent)]"
                : "border-[var(--form-border)] text-[var(--form-ink-tertiary)]"
            }`}
          >
            {prCelebrationsEnabled ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            aria-label={paused ? "Fortsetzen" : "Pausieren"}
            onClick={() => setPaused((p) => !p)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--form-border)] transition-colors hover:bg-[var(--form-surface-2)]"
          >
            {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          </button>
          <CloseButton aria-label="Minimieren" onClick={onMinimize} />
        </div>
      </header>

      {/* Personal Record Celebration Banner */}
      {activePrBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 border-b border-[var(--form-accent)]/30 bg-[var(--form-accent)]/14 px-4 py-3 text-xs"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Award className="h-4 w-4 shrink-0 text-[var(--form-accent)]" aria-hidden="true" />
            <span className="truncate font-medium text-[var(--form-ink-primary)]">
              {activePrBanner.cheerText}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() =>
                cheerPlaying ? stopCheerAudio() : void playCheerSpeech(activePrBanner.cheerText)
              }
              className="inline-flex items-center gap-1 font-semibold text-[var(--form-accent)]"
            >
              {cheerPlaying ? (
                <>
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" /> Stopp
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" /> Vorlesen
                </>
              )}
            </button>
            <button
              type="button"
              aria-label="Meldung schließen"
              onClick={() => {
                stopCheerAudio();
                setActivePrBanner(null);
              }}
              className="p-1 text-[var(--form-ink-secondary)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Rest timer banner */}
      {restLeft !== null && (
        <div className="flex items-center justify-between bg-[var(--form-accent)]/14 px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-2 font-medium tabular-nums">
            <Timer className="h-4 w-4 text-[var(--form-accent)]" aria-hidden="true" />
            Pausentimer: {formatTimer(restLeft)}
          </span>
          <button type="button" onClick={() => setRestLeft(null)} className="font-medium text-[var(--form-accent)]">
            Überspringen
          </button>
        </div>
      )}

      {/* Body */}
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-4 overflow-y-auto px-4 py-5">
        {workout.exercises.map((ex, exIdx) => {
          const isCompleted = ex.sets.length > 0 && ex.sets.every((s) => s.done);
          const isCollapsed = collapsedEx[exIdx] ?? isCompleted;

          if (isCollapsed) {
            const totalVol = ex.sets.reduce((sum, s) => sum + (s.weightKg || 0) * (s.reps || 0), 0);
            return (
              <div
                key={`${ex.exerciseId}-${exIdx}`}
                className="flex items-center justify-between rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)]/60 p-4 transition-colors hover:bg-[var(--form-surface-2)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--form-accent)] text-white">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--form-ink-primary)] truncate">
                      {ex.name}
                    </h3>
                    <p className="text-xs text-[var(--form-ink-secondary)] tabular-nums">
                      {ex.sets.length} Sätze erledigt
                      {totalVol > 0 ? ` · ${formatWeight(totalVol, unitSystem)}` : ""}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCollapsedEx((prev) => ({ ...prev, [exIdx]: false }))}
                  className="shrink-0 text-xs font-medium text-[var(--form-accent)] hover:underline ml-2"
                >
                  Bearbeiten
                </button>
              </div>
            );
          }

          const progression = evaluateIntelligentProgression(
            ex.exerciseId,
            pastWorkouts,
            unitSystem,
            catalog
          );
          const currentDef = catalog.find((c) => c.id === ex.exerciseId);
          const alternatives = catalog.filter(
            (c) => c.id !== ex.exerciseId && (!currentDef || c.pattern === currentDef.pattern)
          );

          return (
            <Card
              key={`${ex.exerciseId}-${exIdx}`}
              style={{ padding: "18px" }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">{ex.name}</h3>
                  {previousByExercise.get(ex.exerciseId) && (
                    <p className="text-xs text-[var(--form-ink-tertiary)]">
                      Zuletzt: {previousByExercise.get(ex.exerciseId)}
                    </p>
                  )}
                  {progression && (
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--form-accent)]">
                      <strong>{progression.badgeLabel}:</strong> {progression.headline}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {currentDef && (
                    <button
                      type="button"
                      aria-label={`${ex.name} Technikdetails öffnen`}
                      title="Ausführung & wissenschaftliche Details"
                      onClick={() => setDetailExercise(currentDef)}
                      className="p-2 text-[var(--form-ink-tertiary)] hover:text-[var(--form-accent)]"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  {alternatives.length > 0 && (
                    <button
                      type="button"
                      aria-label={`${ex.name} tauschen`}
                      title="Übung tauschen (z. B. Gerät besetzt)"
                      onClick={() => setSwapExIdx((curr) => (curr === exIdx ? null : exIdx))}
                      className="p-2 text-[var(--form-ink-tertiary)] hover:text-[var(--form-ink-primary)]"
                    >
                      <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`${ex.name} einklappen`}
                    title="Übung einklappen"
                    onClick={() => setCollapsedEx((prev) => ({ ...prev, [exIdx]: true }))}
                    className="p-2 text-[var(--form-ink-tertiary)] hover:text-[var(--form-ink-primary)] text-xs font-medium"
                  >
                    Einklappen
                  </button>
                  <button
                    type="button"
                    aria-label={`${ex.name} entfernen`}
                    onClick={() => mutate({ ...workout, exercises: workout.exercises.filter((_, i) => i !== exIdx) })}
                    className="p-2 text-[var(--form-ink-tertiary)] hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {swapExIdx === exIdx && (
                <div className="mt-3 flex flex-wrap gap-1.5 rounded-xl bg-[var(--form-surface-2)] p-2.5 text-xs">
                  <span className="w-full text-[11px] text-[var(--form-ink-tertiary)]">
                    Schnelltausch (gleiches Bewegungsmuster):
                  </span>
                  {alternatives.slice(0, 6).map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => swapExercise(exIdx, alt.id)}
                      className="min-h-[34px] rounded-lg border border-[var(--form-border)] bg-[var(--form-surface-1)] px-2.5 font-medium hover:border-[var(--form-accent)]"
                    >
                      {alt.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 space-y-2">
                <div
                  className={`grid items-center gap-2 px-2 text-[11px] font-medium text-[var(--form-ink-tertiary)] ${
                    ex.isBodyweight
                      ? "grid-cols-[28px_1fr_62px_44px]"
                      : "grid-cols-[28px_1fr_1fr_62px_44px]"
                  }`}
                >
                  <span className="text-center">#</span>
                  {!ex.isBodyweight && (
                    <span className="text-center">Gewicht ({unitSystem})</span>
                  )}
                  <span className="text-center">{ex.isTimed ? "Sek." : "Wdh."}</span>
                  <span className="text-center">RIR</span>
                  <span className="sr-only">Status</span>
                </div>

                {ex.sets.map((s, sIdx) => (
                  <div
                    key={s.id}
                    className={`grid items-center gap-2 rounded-xl px-2 py-2 ${
                      ex.isBodyweight
                        ? "grid-cols-[28px_1fr_62px_44px]"
                        : "grid-cols-[28px_1fr_1fr_62px_44px]"
                    } ${
                      s.done ? "bg-[var(--form-accent)]/10" : "bg-[var(--form-surface-2)]/70"
                    }`}
                  >
                    <span className="text-center text-xs font-medium tabular-nums text-[var(--form-ink-tertiary)]">
                      {sIdx + 1}
                    </span>
                    {!ex.isBodyweight && (
                      <input
                        type="number"
                        min={0}
                        max={500}
                        step={0.5}
                        aria-label={`Gewicht Satz ${sIdx + 1}`}
                        value={s.weightKg}
                        onChange={(e) => updateSet(exIdx, sIdx, { weightKg: Math.max(0, Number(e.target.value) || 0) })}
                        className="h-10 w-full rounded-lg border border-[var(--form-border)] bg-[var(--form-surface-1)] px-2 text-center text-sm tabular-nums outline-none focus-visible:border-[var(--form-accent)]"
                        placeholder={unitSystem}
                      />
                    )}
                    <input
                      type="number"
                      min={0}
                      max={300}
                      aria-label={ex.isTimed ? `Sekunden Satz ${sIdx + 1}` : `Wiederholungen Satz ${sIdx + 1}`}
                      value={ex.isTimed ? s.durationSec ?? 30 : s.reps}
                      onChange={(e) =>
                        updateSet(
                          exIdx,
                          sIdx,
                          ex.isTimed
                            ? { durationSec: Math.max(0, Number(e.target.value) || 0) }
                            : { reps: Math.max(0, Number(e.target.value) || 0) }
                        )
                      }
                      className="h-10 w-full rounded-lg border border-[var(--form-border)] bg-[var(--form-surface-1)] px-2 text-center text-sm tabular-nums outline-none focus-visible:border-[var(--form-accent)]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={6}
                      aria-label={`RIR Satz ${sIdx + 1}`}
                      value={s.rir ?? 2}
                      onChange={(e) => updateSet(exIdx, sIdx, { rir: Math.max(0, Math.min(6, Number(e.target.value) || 0)) })}
                      className="h-10 w-full rounded-lg border border-[var(--form-border)] bg-[var(--form-surface-1)] px-1 text-center text-xs tabular-nums outline-none focus-visible:border-[var(--form-accent)]"
                      placeholder="RIR"
                    />
                    <button
                      type="button"
                      aria-label={`Satz ${sIdx + 1} als erledigt markieren`}
                      onClick={() => updateSet(exIdx, sIdx, { done: !s.done })}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                        s.done
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)] text-white"
                          : "border-[var(--form-border)] bg-[var(--form-surface-1)]"
                      }`}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => addSet(exIdx)}
                    className="inline-flex min-h-[38px] items-center gap-1 text-xs font-medium text-[var(--form-accent)]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Satz hinzufügen
                  </button>
                  {ex.isBodyweight && (
                    <span className="text-[11px] text-[var(--form-ink-tertiary)]">
                      Körpergewicht
                    </span>
                  )}
                </div>
              </div>
            </Card>
          );
        })}

        {/* Add Exercise (Progressive Disclosure) */}
        {!showAddExercise ? (
          <div className="flex justify-center pt-1">
            <Button
              variant="bordered"
              size="sm"
              onClick={() => setShowAddExercise(true)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Weitere Übung hinzufügen
            </Button>
          </div>
        ) : (
          <Card style={{ padding: "16px" }}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={addExerciseId}
                onChange={(e) => setAddExerciseId(e.target.value)}
                aria-label="Übung auswählen"
                className="form-select flex-1"
              >
                {EXERCISE_LIBRARY.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.primaryMuscle})
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <Button variant="borderless" size="sm" onClick={() => setShowAddExercise(false)}>
                  Abbrechen
                </Button>
                <Button
                  variant="prominent"
                  size="sm"
                  onClick={() => {
                    addExercise();
                    setShowAddExercise(false);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Hinzufügen
                </Button>
              </div>
            </div>
          </Card>
        )}

        <Card style={{ padding: "14px 16px" }}>
          <div className="flex items-center justify-between text-xs">
            <span>Auto-Pausentimer (Sek.)</span>
            <select
              value={autoRestSec}
              onChange={(e) => setAutoRestSec(Number(e.target.value))}
              aria-label="Auto-Pausentimer Sekunden"
              className="form-select h-9 text-xs"
            >
              <option value={45}>45 s</option>
              <option value={60}>60 s</option>
              <option value={75}>75 s</option>
              <option value={90}>90 s</option>
              <option value={120}>120 s</option>
            </select>
          </div>
        </Card>
      </div>

      {/* Footer */}
      <footer className="pb-safe border-t border-[var(--form-border)] bg-[var(--form-surface-1)] px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {lastUndo && (
              <Button variant="borderless" size="sm" onClick={() => { onChange(lastUndo); setLastUndo(null); }}>
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                Zurück
              </Button>
            )}
            <Button variant="borderless" destructive size="sm" onClick={onDiscard}>
              Verwerfen
            </Button>
          </div>
          <Button
            variant="prominent"
            onClick={() =>
              setSummary({
                ...workout,
                totalSets: countCompletedSets(workout.exercises),
                totalVolumeKg: calculateWorkoutVolumeKg(workout.exercises),
                status: "completed",
              })
            }
          >
            Workout beenden
          </Button>
        </div>
      </footer>

      {detailExercise && (
        <ExerciseDetailModal
          exercise={detailExercise}
          onClose={() => setDetailExercise(null)}
        />
      )}
    </div>
  );
}
