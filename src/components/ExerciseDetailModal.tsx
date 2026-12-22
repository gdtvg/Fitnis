import { CloseButton, Separator } from "@lenso/ui";
import { ExternalLink } from "lucide-react";
import type { ExerciseDefinition } from "@/src/types/fitness";
import { EQUIPMENT_LABELS } from "@/src/data/exercises";
import { SUB_MUSCLE_BY_ID } from "@/src/data/muscle-groups";
import { STUDY_BY_ID, TRAINING_SCIENCE_RULES } from "@/src/data/scientific-studies";
import { LiveExercisePlayer } from "./LiveExercisePlayer";

interface ExerciseDetailModalProps {
  exercise: ExerciseDefinition;
  onClose: () => void;
}

/**
 * Complete 9-part scientific exercise detail modal:
 * 1. Bewegungsablauf & Live-Demo
 * 2. Richtige Ausgangsposition
 * 3. Schrittweise Ausführung
 * 4. Atmung & Bewegungsumfang (ROM)
 * 5. Häufige Technikfehler
 * 6. Sicherheitshinweise
 * 7. Einfachere Varianten (Regression)
 * 8. Schwerere Varianten (Progression)
 * 9. Wissenschaftliche Quellen & Biomechanik
 */
export function ExerciseDetailModal({ exercise, onClose }: ExerciseDetailModalProps) {
  const subLabels = exercise.subMuscles
    .map((id) => SUB_MUSCLE_BY_ID.get(id)?.label)
    .filter(Boolean)
    .join(", ");
  const studies = exercise.studyIds
    .map((id) => STUDY_BY_ID.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={exercise.name}
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] border border-[var(--form-border)] bg-[var(--form-surface-1)] p-6 shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-[var(--form-ink-tertiary)]">
              {exercise.primaryMuscle}
              {subLabels ? ` · ${subLabels}` : ""} · {exercise.trainingType} · {exercise.difficulty}
            </div>
            <h2 className="mt-1 text-xl font-semibold text-[var(--form-ink-primary)]">
              {exercise.name}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--form-ink-secondary)]">
              Ausrüstung: {exercise.equipment.map((eq) => EQUIPMENT_LABELS[eq]).join(", ")}
              {exercise.secondaryMuscles.length > 0
                ? ` · Mittrainiert: ${exercise.secondaryMuscles.join(", ")}`
                : ""}
            </p>
          </div>
          <CloseButton aria-label="Schließen" onClick={onClose} />
        </div>

        {/* 1. Bewegungsablauf & Live-Video */}
        <div className="mt-4 space-y-2">
          <LiveExercisePlayer exercise={exercise} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--form-ink-tertiary)] tabular-nums">
            <span>
              Richtwerte: {exercise.defaultSets} Sätze × {exercise.defaultReps} · {exercise.defaultRir} ·{" "}
              {exercise.defaultRestSec}s Pause
            </span>
          </div>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          {/* 2. Ausgangsposition */}
          <div className="rounded-2xl bg-[var(--form-surface-2)]/75 p-4">
            <h3 className="text-xs font-semibold text-[var(--form-ink-tertiary)]">
              1. Richtige Ausgangsposition
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--form-ink-primary)]">
              {exercise.startingPosition}
            </p>
          </div>

          {/* 3. Schrittweise Ausführung */}
          <div>
            <h3 className="text-xs font-semibold text-[var(--form-ink-tertiary)]">
              2. Schrittweise Ausführung & Bewegungsablauf
            </h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--form-ink-primary)] sm:text-sm">
              {exercise.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>

          <Separator />

          {/* 4, 7 & 8. Atmung, ROM & Varianten */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-[var(--form-surface-2)]/75 p-4">
              <div className="text-xs font-semibold text-[var(--form-ink-tertiary)]">
                3. Atmung & Bewegungsumfang (ROM)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                <strong className="text-[var(--form-ink-primary)]">Atmung:</strong> {exercise.breathing}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                <strong className="text-[var(--form-ink-primary)]">ROM:</strong> {exercise.rom}
              </p>
            </div>

            <div className="rounded-2xl bg-[var(--form-surface-2)]/75 p-4">
              <div className="text-xs font-semibold text-[var(--form-ink-tertiary)]">
                4. Einfachere & schwerere Varianten
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                <strong className="text-[var(--form-ink-primary)]">Leichter:</strong> {exercise.regression}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                <strong className="text-[var(--form-ink-primary)]">Schwerer:</strong> {exercise.progression}
              </p>
            </div>
          </div>

          {/* 5 & 6. Häufige Fehler & Sicherheitshinweise */}
          <div className="rounded-2xl bg-[var(--form-surface-2)]/75 p-4 space-y-1.5">
            <div className="text-xs font-semibold text-[var(--form-ink-tertiary)]">
              5. Häufige Technikfehler & Sicherheitshinweise
            </div>
            <p className="text-xs leading-relaxed text-[var(--form-ink-secondary)]">
              <strong className="text-[var(--form-ink-primary)]">Sicherheit:</strong> {exercise.safetyNote}
            </p>
            <p className="text-xs leading-relaxed text-[var(--form-ink-tertiary)]">
              <strong className="text-[var(--form-ink-primary)]">Häufige Fehler:</strong> {exercise.commonMistakes.join(" · ")}
            </p>
          </div>

          {/* 9. Wissenschaftliche Bewertung, Biomechanik & Quellen */}
          <div className="rounded-2xl bg-[var(--form-surface-2)]/75 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--form-ink-primary)]">
                6. Wissenschaftliche Einordnung & Biomechanik
              </div>
              <span className="text-[11px] font-medium text-[var(--form-accent)]">
                {exercise.evidenceType} · Qualität: {exercise.evidence.quality}
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[var(--form-ink-secondary)]">
              {exercise.evidence.note}
            </p>

            <div className="grid grid-cols-1 gap-1.5 border-t border-[var(--form-border)] pt-2.5 text-[11px] text-[var(--form-ink-secondary)] sm:grid-cols-2">
              <div>
                <strong className="text-[var(--form-ink-primary)]">Spannungsprofil:</strong> {exercise.biomechanicalProfile.tensionRegion}
              </div>
              <div>
                <strong className="text-[var(--form-ink-primary)]">Stabilität:</strong> {exercise.biomechanicalProfile.stability}
              </div>
              <div>
                <strong className="text-[var(--form-ink-primary)]">Überladbarkeit:</strong> {exercise.biomechanicalProfile.overloadability}
              </div>
              <div>
                <strong className="text-[var(--form-ink-primary)]">Reiz / Ermüdung:</strong> {exercise.biomechanicalProfile.stimulusToFatigue}
              </div>
            </div>

            {studies.length > 0 && (
              <div className="border-t border-[var(--form-border)] pt-2.5 divide-y divide-[var(--form-border)]">
                <div className="pb-1.5 text-[11px] font-semibold text-[var(--form-ink-tertiary)]">
                  Verknüpfte wissenschaftliche Quellen
                </div>
                {studies.map((study) => (
                  <div key={study.id} className="py-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--form-ink-primary)]">
                        {study.shortTitle}
                      </span>
                      <a
                        href={study.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-[var(--form-accent)] hover:underline"
                      >
                        {study.pmid ? `PMID ${study.pmid}` : "Quelle"}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                    <p className="mt-1 text-[var(--form-ink-secondary)]">{study.keyFindingsDe[0]}</p>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-[var(--form-ink-tertiary)]">
              Hinweis: {TRAINING_SCIENCE_RULES.emgGuardrail}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
