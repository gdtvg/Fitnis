import { useMemo, useState } from "react";
import { Button, Card, ProgressBar, Separator, Switch } from "@lenso/ui";
import { FlaskConical, Sparkles, TrendingUp } from "lucide-react";
import type { AppState } from "@/src/types/fitness";
import {
  calculateMuscleGainProjection,
  calculateScientificProtein,
  calculateStrengthPercent,
  detectDeloadRecommendation,
} from "@/src/lib/science-and-xp";
import { estimate1RM, formatWeight } from "@/src/lib/fitness-math";

interface ScienceLabSectionProps {
  state: AppState;
  onUpdateProfile: (patch: Partial<AppState["profile"]>) => void;
}

export function ScienceLabSection({ state, onUpdateProfile }: ScienceLabSectionProps) {
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const weightKg = state.profile.weightKg || state.measurements[0]?.weightKg || 75;
  const age = state.profile.age;
  const experience = state.profile.experienceLevel || "Einsteiger";
  const daysPerWeek = state.profile.daysPerWeek || 3;
  const takesCreatine = Boolean(state.profile.takesCreatine);

  const proteinInfo = useMemo(
    () =>
      calculateScientificProtein({
        weightKg,
        goal: state.profile.fitnessGoal,
        customPerKg: state.profile.customProteinPerKg,
      }),
    [weightKg, state.profile.fitnessGoal, state.profile.customProteinPerKg]
  );

  // Recent 28-day consistency percentage
  const consistencyPct = useMemo(() => {
    const cutoff = Date.now() - 28 * 86400000;
    const recentCount = state.workouts.filter((w) => {
      if (w.status !== "completed") return false;
      const t = Date.parse(w.dateKey);
      return Number.isFinite(t) && t >= cutoff;
    }).length;
    const targetCount = Math.max(1, daysPerWeek * 4);
    return Math.max(25, Math.min(100, Math.round((recentCount / targetCount) * 100) || 65));
  }, [state.workouts, daysPerWeek]);

  const projection = useMemo(
    () =>
      calculateMuscleGainProjection({
        experience,
        consistencyPct,
        proteinEfficiencyPct: proteinInfo.efficiencyPct,
        takesCreatine,
        age,
        weightKg,
      }),
    [experience, consistencyPct, proteinInfo.efficiencyPct, takesCreatine, age, weightKg]
  );

  const deload = useMemo(() => detectDeloadRecommendation(state.workouts), [state.workouts]);

  const strengthRows = useMemo(() => {
    const best = new Map<string, { name: string; weightKg: number; reps: number; e1rm: number }>();
    for (const w of state.workouts) {
      if (w.status !== "completed") continue;
      for (const ex of w.exercises) {
        if (ex.isBodyweight || ex.isTimed) continue;
        for (const s of ex.sets) {
          if (!s.done || s.weightKg <= 0 || s.reps <= 0) continue;
          const e1rm = estimate1RM(s.weightKg, s.reps);
          if (!e1rm) continue;
          const prev = best.get(ex.exerciseId);
          if (!prev || e1rm > prev.e1rm) {
            best.set(ex.exerciseId, { name: ex.name, weightKg: s.weightKg, reps: s.reps, e1rm });
          }
        }
      }
    }
    return Array.from(best.values())
      .map((entry) => ({
        ...entry,
        ...calculateStrengthPercent({
          exerciseName: entry.name,
          weightKg: entry.weightKg,
          reps: entry.reps,
          bodyWeightKg: weightKg,
        }),
      }))
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 6);
  }, [state.workouts, weightKg]);

  const avgStrengthPct =
    strengthRows.length > 0
      ? Math.round(strengthRows.reduce((s, r) => s + r.percent, 0) / strengthRows.length)
      : null;

  const requestAiProjection = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const resp = await fetch("/api/gemini/muscle-projection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weightKg,
          age,
          experienceLevel: experience,
          daysPerWeek,
          proteinPerKg: proteinInfo.selectedPerKg,
          takesCreatine,
          consistencyPct,
          yearlyRange: `${projection.yearlyLowKg.toFixed(1).replace(".", ",")}–${projection.yearlyHighKg.toFixed(1).replace(".", ",")}`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.analysis) {
        setAiError(data?.error || "KI-Einschätzung aktuell nicht verfügbar.");
        return;
      }
      setAiAnalysis(data.analysis);
    } catch {
      setAiError("Verbindung zum Server fehlgeschlagen.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {deload.needed && (
        <div className="rounded-[20px] border border-amber-500/35 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <strong className="font-semibold">Regenerations-Hinweis (Deload):</strong>{" "}
          {deload.reason}
        </div>
      )}

      <Card style={{ padding: "24px" }}>
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-[var(--form-ink-tertiary)]">
                <FlaskConical className="h-3.5 w-3.5 text-[var(--form-accent)]" aria-hidden="true" />
                <span>Wissenschafts-Labor · Basis {weightKg.toLocaleString("de-DE", { maximumFractionDigits: 1 })} kg Körpergewicht</span>
              </div>
              <h2 className="mt-1 text-lg font-semibold">
                Protein-Effizienz & Muskelaufbau-Prognose
              </h2>
            </div>

            <Button
              size="sm"
              variant="bordered"
              isLoading={aiLoading}
              onClick={() => void requestAiProjection()}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              KI-Analyse
            </Button>
          </div>

          {/* Flat Apple HIG metric strip without nested card-in-card boxes */}
          <div className="grid grid-cols-2 gap-4 border-y border-[var(--form-border)] py-4 lg:grid-cols-4">
            <div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Optimal (Studien)</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{proteinInfo.optimalGrams} g</div>
              <div className="text-[11px] text-[var(--form-ink-secondary)] tabular-nums">
                {proteinInfo.optimalPerKg.toFixed(1).replace(".", ",")} g/kg
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Protein-Effizienz</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-[var(--form-accent)]">
                {proteinInfo.efficiencyPct}%
              </div>
              <div className="text-[11px] text-[var(--form-ink-secondary)] tabular-nums">
                bei {proteinInfo.selectedPerKg.toFixed(1).replace(".", ",")} g/kg ({proteinInfo.selectedGrams} g)
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Gesch. Aufbau / Jahr</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {projection.yearlyLowKg.toFixed(1).replace(".", ",")}–{projection.yearlyHighKg.toFixed(1).replace(".", ",")} kg
              </div>
              <div className="text-[11px] text-[var(--form-ink-secondary)] tabular-nums">
                ~{projection.monthlyLowKg.toFixed(2).replace(".", ",")}–{projection.monthlyHighKg.toFixed(2).replace(".", ",")} kg / Monat
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">%-Stärke gesamt</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {avgStrengthPct !== null ? `${avgStrengthPct}%` : "—"}
              </div>
              <div className="text-[11px] text-[var(--form-ink-secondary)]">
                {strengthRows.length > 0 ? `${strengthRows.length} Übungen erfasst` : "Noch keine Gewichts-PRs"}
              </div>
            </div>
          </div>

          {/* Interactive protein slider including 2.7 g/kg comparison */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label htmlFor="protein-factor-slider" className="font-medium text-[var(--form-ink-primary)]">
                Protein-Faktor vergleichen (g pro kg Körpergewicht)
              </label>
              <span className="tabular-nums text-[var(--form-ink-secondary)]">
                Vergleich 2,7 g/kg = {proteinInfo.comparison27Grams} g
              </span>
            </div>
            <input
              id="protein-factor-slider"
              type="range"
              min={1.0}
              max={2.8}
              step={0.1}
              value={proteinInfo.selectedPerKg}
              onChange={(e) => {
                const val = Number(e.target.value);
                const nextGrams = Math.round((weightKg * val) / 5) * 5;
                onUpdateProfile({
                  customProteinPerKg: val,
                  proteinGoalGrams: Math.max(40, Math.min(400, nextGrams)),
                });
              }}
              className="w-full accent-[var(--form-accent)]"
            />
            <div className="flex justify-between text-[10px] tabular-nums text-[var(--form-ink-tertiary)]">
              <span>1,0 g/kg</span>
              <span>1,6 g/kg (Optimal)</span>
              <span>2,2 g/kg</span>
              <span>2,7 g/kg</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--form-ink-secondary)]">
              {proteinInfo.note}
            </p>
          </div>

          <Separator />

          {/* Optional Creatine toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-[var(--form-ink-primary)]">
                Ich nehme optional Kreatin
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                Kein Muss. Wir trennen mögliche anfängliche Wassereinlagerung im Muskel (ca. 0,5–1,4 kg bei Erwachsenen) klar von echtem Muskelaufbau.
              </p>
            </div>
            <Switch
              checked={takesCreatine}
              onCheckedChange={(v: boolean) => onUpdateProfile({ takesCreatine: v })}
              aria-label="Kreatin berücksichtigen"
            >
              <Switch.Control>
                <Switch.Thumb />
              </Switch.Control>
            </Switch>
          </div>

          <p className="text-xs leading-relaxed text-[var(--form-ink-secondary)]">
            {projection.summary}
          </p>

          {aiError && (
            <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
              {aiError}
            </div>
          )}
          {aiAnalysis && (
            <div className="rounded-2xl border border-[var(--form-accent)]/30 bg-[var(--form-accent)]/8 p-4 text-xs leading-relaxed text-[var(--form-ink-primary)] whitespace-pre-line">
              {aiAnalysis}
            </div>
          )}
        </div>
      </Card>

      {/* Relative Strength Percentages */}
      {strengthRows.length > 0 && (
        <Card style={{ padding: "20px" }}>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--form-accent)]" aria-hidden="true" />
            <h2 className="text-base font-semibold">Prozentuale Stärke pro Übung</h2>
          </div>
          <p className="mt-1 text-xs text-[var(--form-ink-tertiary)]">
            Geschätztes 1RM im Verhältnis zu deinem Körpergewicht ({weightKg.toLocaleString("de-DE", { maximumFractionDigits: 1 })} kg) – Orientierungswerte, kein medizinischer Test.
          </p>
          <div className="mt-4 space-y-3.5">
            {strengthRows.map((row) => (
              <div key={row.name}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
                  <span className="truncate font-medium text-[var(--form-ink-primary)]">
                    {row.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-[var(--form-ink-secondary)]">
                    {row.percent}% · {row.tierLabel} · 1RM ~{formatWeight(row.e1rm, state.profile.unitSystem)}
                  </span>
                </div>
                <ProgressBar value={row.percent} aria-label={`${row.name} ${row.percent}%`}>
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
                <div className="mt-1 text-[11px] tabular-nums text-[var(--form-ink-tertiary)]">
                  Nächster Meilenstein: ca. {formatWeight(row.nextMilestoneKg, state.profile.unitSystem)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

