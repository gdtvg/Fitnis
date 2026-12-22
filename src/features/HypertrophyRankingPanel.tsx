import { useMemo, useState } from "react";
import { Button, Card, EmptyState, Separator } from "@lenso/ui";
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Play,
  Sparkles,
  Zap,
} from "lucide-react";
import type {
  ExerciseDefinition,
  HypertrophyEnvironmentId,
  SubMuscleGroupId,
  UserProfile,
} from "@/src/types/fitness";
import { EQUIPMENT_LABELS, EXERCISE_BY_ID } from "@/src/data/exercises";
import {
  HYPERTROPHY_ENVIRONMENTS,
  MACRO_AREAS,
  SUB_MUSCLE_BY_ID,
  SUB_MUSCLE_GROUPS,
} from "@/src/data/muscle-groups";
import { STUDY_BY_ID, TRAINING_SCIENCE_RULES } from "@/src/data/scientific-studies";
import { getRankingForSubMuscleAndEnv, isMinorAge } from "@/src/lib/hypertrophy-engine";
import { LiveExercisePlayer } from "@/src/components/LiveExercisePlayer";

interface HypertrophyRankingPanelProps {
  profile: UserProfile;
  onSelectExercise: (ex: ExerciseDefinition) => void;
}

function resolveDefaultEnvId(profile: UserProfile): HypertrophyEnvironmentId {
  const envId = profile.activeEnvironmentId || "";
  if (envId.includes("bodyweight") || envId.includes("home_bodyweight")) return "E_bodyweight";
  if (envId.includes("weights") || envId.includes("dumbbell")) return "C_home_dumbbells";
  if (envId.includes("band")) return "D_resistance_bands";
  if (envId.includes("free_weight") || envId.includes("barbell")) return "B_gym_free_weights";
  return "A_gym_machines";
}

export function HypertrophyRankingPanel({
  profile,
  onSelectExercise,
}: HypertrophyRankingPanelProps) {
  const [macroArea, setMacroArea] = useState<(typeof MACRO_AREAS)[number]>("Brust");
  const subMusclesInMacro = useMemo(
    () => SUB_MUSCLE_GROUPS.filter((m) => m.macroArea === macroArea),
    [macroArea]
  );

  const [subMuscleId, setSubMuscleId] = useState<SubMuscleGroupId>("chest_overall");
  const [envId, setEnvId] = useState<HypertrophyEnvironmentId>(() => resolveDefaultEnvId(profile));
  const [aiCommentary, setAiCommentary] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [previewExerciseId, setPreviewExerciseId] = useState<string | null>(null);
  const [expandedRanks, setExpandedRanks] = useState<Record<string, boolean>>({});

  const toggleRankExpanded = (key: string) => {
    setExpandedRanks((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSelectMacro = (nextMacro: (typeof MACRO_AREAS)[number]) => {
    setMacroArea(nextMacro);
    const first = SUB_MUSCLE_GROUPS.find((m) => m.macroArea === nextMacro);
    if (first) {
      setSubMuscleId(first.id);
      setAiCommentary(null);
    }
  };

  const activeSubMeta = SUB_MUSCLE_BY_ID.get(subMuscleId) || subMusclesInMacro[0];
  const activeEnvMeta =
    HYPERTROPHY_ENVIRONMENTS.find((e) => e.id === envId) || HYPERTROPHY_ENVIRONMENTS[0];

  const ranked = useMemo(
    () => getRankingForSubMuscleAndEnv(subMuscleId, envId),
    [subMuscleId, envId]
  );

  const minorMode = isMinorAge(profile.age);

  const handleFetchAiExplanation = async () => {
    setLoadingAi(true);
    try {
      const resp = await fetch("/api/gemini/rank-exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subMuscleId,
          environmentId: envId,
          goal: profile.fitnessGoal || "Muskelaufbau",
          age: profile.age,
        }),
      });
      const data = await resp.json();
      if (resp.ok && typeof data?.commentary === "string" && data.commentary.trim()) {
        setAiCommentary(data.commentary.trim());
      } else {
        setAiCommentary(
          "KI-Begründung ist aktuell nicht erreichbar – die obige Ranking-Reihenfolge basiert direkt auf unserer Evidenz- und Biomechanik-Matrix."
        );
      }
    } catch {
      setAiCommentary(
        "KI-Begründung konnte gerade nicht geladen werden. Die Evidenz-Einordnung der Übungen bleibt vollständig verfügbar."
      );
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Unified Filter Control Surface */}
      <Card variant="default" style={{ padding: "20px" }}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 max-w-2xl">
            <h2 className="text-lg font-semibold text-[var(--form-ink-primary)]">
              Wissenschaftliches Übungsranking
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
              Die evidenzbasiert sinnvollsten Übungen je Muskelbereich – geordnet nach direkter
              Hypertrophie-Evidenz, Dehnungsspannung, Stabilität und Überladbarkeit.
            </p>
          </div>
          <div className="shrink-0">
            <Button
              size="sm"
              variant="bordered"
              isLoading={loadingAi}
              onClick={() => void handleFetchAiExplanation()}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ranking begründen</span>
            </Button>
          </div>
        </div>

        {/* Step 1: Macro Area */}
        <div className="mt-4 flex flex-wrap gap-2">
          {MACRO_AREAS.map((area) => (
            <Button
              key={area}
              size="sm"
              variant={macroArea === area ? "prominent" : "bordered"}
              onClick={() => handleSelectMacro(area)}
            >
              {area}
            </Button>
          ))}
        </div>

        {/* Step 2: Sub-Muscle Segmented Strip */}
        <div className="mt-3 inline-flex flex-wrap gap-1 rounded-2xl bg-[var(--form-surface-2)] p-1">
          {subMusclesInMacro.map((sub) => {
            const active = subMuscleId === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSubMuscleId(sub.id);
                  setAiCommentary(null);
                }}
                className={`min-h-[34px] rounded-xl px-3 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--form-surface-1)] text-[var(--form-ink-primary)] shadow-xs"
                    : "text-[var(--form-ink-secondary)] hover:text-[var(--form-ink-primary)]"
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>

        {/* Step 3: Environment A..E matrix with clear active badge */}
        <div className="mt-4 grid grid-cols-1 divide-y divide-[var(--form-border)] overflow-hidden rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)]/55 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {HYPERTROPHY_ENVIRONMENTS.map((env) => {
            const active = env.id === envId;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => {
                  setEnvId(env.id);
                  setAiCommentary(null);
                }}
                className={`px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? "bg-[var(--form-surface-1)] text-[var(--form-ink-primary)]"
                    : "text-[var(--form-ink-secondary)] hover:bg-[var(--form-surface-1)]/50"
                }`}
              >
                <div
                  className={`text-[11px] font-semibold ${
                    active ? "text-[var(--form-accent)]" : "text-[var(--form-ink-tertiary)]"
                  }`}
                >
                  Umgebung {env.shortCode}
                </div>
                <div className="mt-0.5 text-xs font-medium text-[var(--form-ink-primary)]">
                  {env.label.replace(/^[^·]+·\s*/, "")}
                </div>
              </button>
            );
          })}
        </div>

        {/* Context info with intelligent volume default */}
        {activeSubMeta && (
          <>
            <Separator style={{ marginTop: "16px", marginBottom: "14px" }} />
            <div className="text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--form-ink-primary)]">
                  {activeSubMeta.label} · Umgebung {activeEnvMeta.shortCode} ({activeEnvMeta.label})
                </span>
                <span className="font-medium text-[var(--form-accent)] tabular-nums">
                  Zielvolumen: {minorMode ? activeSubMeta.weeklySetsMinorMax : activeSubMeta.weeklySetsOptimalAdult}
                </span>
              </div>
              <p className="mt-1 text-[var(--form-ink-secondary)]">{activeSubMeta.anatomyNote}</p>
              {minorMode && (
                <p className="mt-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                  Alters-Schutzaktiv: {TRAINING_SCIENCE_RULES.minorsSafetyGuardrail}
                </p>
              )}
            </div>
          </>
        )}
      </Card>

      {/* Optional Gemini RAG Commentary */}
      {aiCommentary && (
        <div className="rounded-[20px] border border-[var(--form-accent)]/35 bg-[var(--form-accent)]/8 p-4 text-xs leading-relaxed text-[var(--form-ink-primary)]">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--form-accent)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Wissenschaftliche Einordnung
          </div>
          {aiCommentary}
        </div>
      )}

      {/* Ranked Results with Progressive Disclosure */}
      {ranked.length === 0 ? (
        <Card variant="default" style={{ padding: "24px" }}>
          <EmptyState>
            <EmptyState.Content>
              <EmptyState.Icon variant="circle">
                <FlaskConical className="h-6 w-6" aria-hidden="true" />
              </EmptyState.Icon>
              <EmptyState.Message>
                <EmptyState.Title>Keine künstlichen Füll-Übungen</EmptyState.Title>
                <EmptyState.Description>
                  Für „{activeSubMeta?.label}“ existieren in Umgebung {activeEnvMeta.shortCode} keine eigenständigen,
                  ausreichend geeigneten Übungen ohne Doppelungen.
                </EmptyState.Description>
              </EmptyState.Message>
            </EmptyState.Content>
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--form-ink-tertiary)]">
            <span>
              Top-Empfehlung: Platz 1 (mit {ranked.length - 1} alternativen Übungen)
            </span>
            <span>Evidenz & Biomechanik</span>
          </div>

          {ranked.map((item, index) => {
            const ex = EXERCISE_BY_ID.get(item.exerciseId);
            if (!ex) return null;
            const studyTitles = item.studyIds
              .map((sid) => STUDY_BY_ID.get(sid))
              .filter((s): s is NonNullable<typeof s> => Boolean(s));
            const isPreviewOpen = previewExerciseId === ex.id;
            const itemKey = `${item.subMuscleId}-${item.environmentId}-${item.exerciseId}`;
            const isTopRank = index === 0;
            const isExpanded = isTopRank || Boolean(expandedRanks[itemKey]);

            return (
              <Card
                key={itemKey}
                variant="default"
                style={{
                  padding: "20px",
                  borderColor: isTopRank ? "var(--form-accent)" : undefined,
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--form-ink-tertiary)]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--form-accent)]">
                        {isTopRank ? (
                          <Zap className="h-3.5 w-3.5 fill-[var(--form-accent)]" aria-hidden="true" />
                        ) : (
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Platz {item.rank} {isTopRank ? "· Spitzenreiter" : ""}
                      </span>
                      <span>·</span>
                      <span>{ex.trainingType}</span>
                      <span>·</span>
                      <span>{item.evidenceType}</span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[var(--form-ink-primary)]">
                      {ex.name}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--form-ink-secondary)] tabular-nums">
                      {ex.equipment.map((eq) => EQUIPMENT_LABELS[eq]).join(", ")} · {ex.defaultSets} ×{" "}
                      {ex.defaultReps} · {ex.defaultRir}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant={isPreviewOpen ? "prominent" : "bordered"}
                      aria-expanded={isPreviewOpen}
                      onClick={() =>
                        setPreviewExerciseId((prev) => (prev === ex.id ? null : ex.id))
                      }
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isPreviewOpen ? "Ausblenden" : "Live"}</span>
                    </Button>
                    <Button size="sm" variant="borderless" onClick={() => onSelectExercise(ex)}>
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Details</span>
                    </Button>
                  </div>
                </div>

                {isPreviewOpen && (
                  <div className="mt-3">
                    <LiveExercisePlayer exercise={ex} compact />
                  </div>
                )}

                {/* Progressive disclosure for details */}
                {isExpanded ? (
                  <div className="mt-3 space-y-2 border-t border-[var(--form-border)] pt-3">
                    <p className="text-xs leading-relaxed text-[var(--form-ink-primary)]">
                      {item.rationaleDe}
                    </p>
                    <p className="text-[11px] text-[var(--form-ink-secondary)]">
                      <strong>Biomechanik:</strong> {item.biomechanicsSummaryDe}
                    </p>

                    {studyTitles.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--form-ink-tertiary)] pt-1">
                        <span>Quellen:</span>
                        {studyTitles.map((s) => (
                          <a
                            key={s.id}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--form-accent)] hover:underline"
                          >
                            {s.shortTitle.split("·")[0].trim()}
                            {s.pmid ? ` (PMID ${s.pmid})` : ""}
                          </a>
                        ))}
                      </div>
                    )}

                    {!isTopRank && (
                      <button
                        type="button"
                        onClick={() => toggleRankExpanded(itemKey)}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--form-ink-tertiary)] hover:text-[var(--form-ink-primary)] pt-1"
                      >
                        Weniger anzeigen <ChevronUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-center justify-between border-t border-[var(--form-border)] pt-2.5">
                    <span className="text-[11px] text-[var(--form-ink-tertiary)] truncate max-w-md">
                      {item.rationaleDe.slice(0, 90)}…
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleRankExpanded(itemKey)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs text-[var(--form-accent)] hover:underline"
                    >
                      Biomechanik & Studien <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
