import { useMemo, useState, type FormEvent } from "react";
import { Button, Card, EmptyState, SegmentedControl } from "@lenso/ui";
import { ChevronLeft, ChevronRight, FlaskConical, LineChart, Lock, Plus, Scale, Trash2, Trophy } from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AppState, BodyMeasurement } from "@/src/types/fitness";
import {
  estimate1RM,
  formatWeight,
  getDateKeyInTimezone,
  getDaysInYear,
  getYearDateKeys,
  isLeapYear,
} from "@/src/lib/fitness-math";
import { ScienceLabSection } from "@/src/features/ScienceLabSection";

interface ProgressViewProps {
  state: AppState;
  onUpdateGoal: (annualWorkoutGoal: number) => void;
  onUpdateProfile: (patch: Partial<AppState["profile"]>) => void;
  onAddMeasurement: (entry: BodyMeasurement) => void;
  onDeleteMeasurement: (id: string) => void;
}

const MONTH_LABELS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

export function ProgressView({
  state,
  onUpdateGoal,
  onUpdateProfile,
  onAddMeasurement,
  onDeleteMeasurement,
}: ProgressViewProps) {
  const [subTab, setSubTab] = useState<"jahr" | "labor" | "koerper">("jahr");

  const todayKey = getDateKeyInTimezone(new Date(), state.profile.timezone);
  const currentYear = Number(todayKey.slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [goalDraft, setGoalDraft] = useState(String(state.profile.annualWorkoutGoal));
  const [editingGoal, setEditingGoal] = useState(false);

  // Private measurements form
  const [weightInput, setWeightInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  const yearDays = useMemo(() => getYearDateKeys(year), [year]);
  const completedYearWorkouts = useMemo(
    () =>
      state.workouts.filter(
        (w) => w.status === "completed" && w.dateKey.startsWith(`${year}-`)
      ),
    [state.workouts, year]
  );

  const workoutCountsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of completedYearWorkouts) {
      map.set(w.dateKey, (map.get(w.dateKey) || 0) + 1);
    }
    return map;
  }, [completedYearWorkouts]);

  const restDaySet = useMemo(() => new Set(state.restDayKeys), [state.restDayKeys]);

  const totalMinutes = Math.round(
    completedYearWorkouts.reduce((sum, w) => sum + w.durationSeconds, 0) / 60
  );
  const totalSets = completedYearWorkouts.reduce((sum, w) => sum + w.totalSets, 0);
  const totalVolumeKg = completedYearWorkouts.reduce((sum, w) => sum + w.totalVolumeKg, 0);

  const monthlyData = useMemo(
    () =>
      MONTH_LABELS.map((label, idx) => {
        const prefix = `${year}-${String(idx + 1).padStart(2, "0")}`;
        const count = completedYearWorkouts.filter((w) => w.dateKey.startsWith(prefix)).length;
        return { month: label, workouts: count };
      }),
    [completedYearWorkouts, year]
  );

  // Personal records across all completed workouts
  const personalRecords = useMemo(() => {
    const best = new Map<string, { name: string; weightKg: number; reps: number; e1rm: number | null; dateKey: string }>();
    for (const w of state.workouts) {
      for (const ex of w.exercises) {
        if (ex.isBodyweight || ex.isTimed) continue;
        for (const s of ex.sets) {
          if (!s.done || s.weightKg <= 0) continue;
          const prev = best.get(ex.exerciseId);
          const e1rm = estimate1RM(s.weightKg, s.reps);
          if (!prev || s.weightKg > prev.weightKg || (s.weightKg === prev.weightKg && s.reps > prev.reps)) {
            best.set(ex.exerciseId, {
              name: ex.name,
              weightKg: s.weightKg,
              reps: s.reps,
              e1rm,
              dateKey: w.dateKey,
            });
          }
        }
      }
    }
    return Array.from(best.values()).slice(0, 8);
  }, [state.workouts]);

  const handleSaveGoal = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(730, Math.round(Number(goalDraft) || 120)));
    onUpdateGoal(parsed);
    setGoalDraft(String(parsed));
    setEditingGoal(false);
  };

  const handleAddMeasurement = (e: FormEvent) => {
    e.preventDefault();
    const val = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(val) || val < 20 || val > 400) return;
    onAddMeasurement({
      id: `m-${Date.now().toString(36)}`,
      dateKey: todayKey,
      weightKg: state.profile.unitSystem === "lb" ? Math.round((val / 2.20462) * 10) / 10 : Math.round(val * 10) / 10,
      note: noteInput.trim() || undefined,
    });
    setWeightInput("");
    setNoteInput("");
  };

  const pct = Math.min(
    100,
    Math.round((completedYearWorkouts.length / Math.max(1, state.profile.annualWorkoutGoal)) * 100)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[var(--form-ink-primary)]">
            Fortschritt
          </h1>
          <p className="mt-1 text-sm text-[var(--form-ink-secondary)]">
            Konstanz, wissenschaftliche Kennzahlen und persönliche Bestleistungen
          </p>
        </div>

        {subTab === "jahr" && (
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-1)] p-1 shadow-[var(--form-card-shadow)]">
            <button
              type="button"
              aria-label="Vorheriges Jahr"
              onClick={() => setYear((y) => y - 1)}
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[var(--form-surface-2)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[54px] text-center text-sm font-semibold tabular-nums">{year}</span>
            <button
              type="button"
              aria-label="Nächstes Jahr"
              onClick={() => setYear((y) => y + 1)}
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[var(--form-surface-2)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {/* Focused Navigation Strip */}
      <div className="overflow-x-auto">
        <SegmentedControl
          aria-label="Fortschrittsbereiche"
          value={subTab}
          onValueChange={(v) => setSubTab(v as "jahr" | "labor" | "koerper")}
          items={[
            { value: "jahr", label: "Jahres-Tracking" },
            { value: "labor", label: "Wissenschafts-Labor" },
            { value: "koerper", label: "Körpermessungen" },
          ]}
        />
      </div>

      {/* SUB-TAB 1: JAHRES-TRACKING */}
      {subTab === "jahr" && (
        <div className="space-y-6">
          {/* Year summary metrics */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card style={{ padding: "16px", height: "100%" }}>
              <div className="text-xs text-[var(--form-ink-tertiary)]">Einheiten {year}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {completedYearWorkouts.length}
                <span className="text-sm font-normal text-[var(--form-ink-secondary)]"> / {state.profile.annualWorkoutGoal}</span>
              </div>
              <div className="mt-1 text-xs text-[var(--form-ink-secondary)] tabular-nums">{pct}% des Jahresziels</div>
            </Card>
            <Card style={{ padding: "16px", height: "100%" }}>
              <div className="text-xs text-[var(--form-ink-tertiary)]">Trainingszeit</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{totalMinutes} Min.</div>
              <div className="mt-1 text-xs text-[var(--form-ink-secondary)] tabular-nums">
                {(totalMinutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Std.
              </div>
            </Card>
            <Card style={{ padding: "16px", height: "100%" }}>
              <div className="text-xs text-[var(--form-ink-tertiary)]">Erledigte Sätze</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{totalSets}</div>
              <div className="mt-1 text-xs text-[var(--form-ink-secondary)]">Alle absolvierten Einheiten</div>
            </Card>
            <Card style={{ padding: "16px", height: "100%" }}>
              <div className="text-xs text-[var(--form-ink-tertiary)]">Volumen</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {formatWeight(totalVolumeKg, state.profile.unitSystem)}
              </div>
              <div className="mt-1 text-xs text-[var(--form-ink-secondary)]">Nur gewichtete Sätze</div>
            </Card>
          </div>

          {/* Annual Heatmap */}
          <Card style={{ padding: "24px" }}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Jahresübersicht {year}</h2>
                <p className="text-xs text-[var(--form-ink-tertiary)]">
                  1. Januar bis 31. Dezember · Ruhetage sind kein Rückschritt
                </p>
              </div>

              {!editingGoal ? (
                <Button size="sm" variant="bordered" onClick={() => setEditingGoal(true)}>
                  Ziel anpassen
                </Button>
              ) : (
                <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={730}
                    value={goalDraft}
                    onChange={(e) => setGoalDraft(e.target.value)}
                    aria-label="Jahresziel Workouts"
                    className="form-input h-9 w-20 px-2 text-center tabular-nums"
                  />
                  <Button size="sm" type="submit" variant="prominent">
                    Speichern
                  </Button>
                </form>
              )}
            </div>

            <div className="overflow-x-auto pb-2">
              <div
                data-testid="year-heatmap"
                data-day-count={yearDays.length}
                className="grid min-w-[660px] grid-flow-col grid-rows-7 gap-1"
              >
                {yearDays.map((dk) => {
                  const count = workoutCountsByDay.get(dk) || 0;
                  const isRest = restDaySet.has(dk);
                  const isToday = dk === todayKey;
                  return (
                    <div
                      key={dk}
                      title={`${dk}: ${count > 0 ? `${count} Einheit(en)` : isRest ? "Erholungstag" : "Kein Eintrag"}`}
                      className={`h-3 w-3 rounded-[3px] ${
                        count >= 2
                          ? "bg-[var(--form-accent)]"
                          : count === 1
                            ? "bg-[var(--form-accent)]/70"
                            : isRest
                              ? "bg-emerald-500/35"
                              : "bg-[var(--form-surface-2)]"
                      } ${isToday ? "ring-1 ring-[var(--form-ink-primary)]" : ""}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-[var(--form-ink-tertiary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--form-surface-2)]" /> Ohne Eintrag
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/35" /> Erholungstag
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--form-accent)]/70" /> 1 Einheit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--form-accent)]" /> 2+ Einheiten
              </span>
            </div>
          </Card>

          {/* Monthly Bar Chart & PRs */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card style={{ padding: "20px", height: "100%" }}>
              <h2 className="text-base font-semibold">Monatsverlauf {year}</h2>
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData}>
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--form-ink-tertiary)" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--form-ink-tertiary)" }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--form-surface-1)",
                        border: "1px solid var(--form-border)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="workouts" name="Einheiten" fill="var(--form-accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card style={{ padding: "20px", height: "100%" }}>
              <h2 className="text-base font-semibold">Persönliche Bestleistungen</h2>
              {personalRecords.length === 0 ? (
                <div className="mt-3">
                  <EmptyState>
                    <EmptyState.Content>
                      <EmptyState.Icon variant="circle">
                        <Trophy className="h-5 w-5" aria-hidden="true" />
                      </EmptyState.Icon>
                      <EmptyState.Message>
                        <EmptyState.Title>Noch keine Bestleistungen</EmptyState.Title>
                        <EmptyState.Description>
                          Sobald du gewichtete Sätze abschließt, erscheinen hier automatisch deine Bestwerte.
                        </EmptyState.Description>
                      </EmptyState.Message>
                    </EmptyState.Content>
                  </EmptyState>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--form-border)] text-sm">
                  {personalRecords.map((pr) => (
                    <li key={pr.name} className="flex items-center justify-between gap-3 py-2.5">
                      <div>
                        <div className="font-medium">{pr.name}</div>
                        <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">{pr.dateKey}</div>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="font-semibold">
                          {formatWeight(pr.weightKg, state.profile.unitSystem)} × {pr.reps}
                        </div>
                        {pr.e1rm && (
                          <div className="text-[11px] text-[var(--form-ink-tertiary)]">
                            ~{formatWeight(pr.e1rm, state.profile.unitSystem)} gesch. 1RM
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: WISSENSCHAFTS-LABOR */}
      {subTab === "labor" && (
        <div className="space-y-4">
          <ScienceLabSection state={state} onUpdateProfile={onUpdateProfile} />
        </div>
      )}

      {/* SUB-TAB 3: KÖRPERMESSUNGEN */}
      {subTab === "koerper" && (
        <Card style={{ padding: "24px" }}>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[var(--form-ink-tertiary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">Körpermessungen (freiwillig & privat)</h2>
          </div>
          <p className="mt-1 text-xs text-[var(--form-ink-tertiary)]">
            Niemals für Freunde oder Ranglisten sichtbar. Nur du kannst diese Werte sehen, bearbeiten oder löschen.
          </p>

          <form onSubmit={handleAddMeasurement} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="number"
              step="0.1"
              min="20"
              max="400"
              required
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={`Gewicht (${state.profile.unitSystem})`}
              aria-label={`Gewicht in ${state.profile.unitSystem}`}
              className="form-input tabular-nums sm:w-44"
            />
            <input
              type="text"
              maxLength={300}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Optionale Notiz (z. B. nüchtern nach dem Aufstehen)"
              aria-label="Notiz"
              className="form-input flex-1"
            />
            <Button type="submit" variant="bordered" style={{ height: "44px" }}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Eintragen
            </Button>
          </form>

          {state.measurements.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)]/60 p-4 text-center text-xs text-[var(--form-ink-secondary)]">
              Noch keine Messungen eingetragen. Trage dein erstes Körpergewicht oben ein, um deinen Trend über Zeit zu sehen.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--form-border)] text-sm">
              {state.measurements.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <span className="font-semibold tabular-nums text-[var(--form-ink-primary)]">
                      {m.weightKg ? formatWeight(m.weightKg, state.profile.unitSystem) : "—"}
                    </span>
                    <span className="ml-2 text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                      {m.dateKey}
                      {m.note ? ` · ${m.note}` : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Messwert vom ${m.dateKey} löschen`}
                    onClick={() => onDeleteMeasurement(m.id)}
                    className="p-2 text-[var(--form-ink-tertiary)] hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}

