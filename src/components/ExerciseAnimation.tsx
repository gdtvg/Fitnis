import type { ExerciseAnimationKind } from "@/src/types/fitness";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Calm, minimalist in-app SVG motion diagrams for exercises.
 * Respects prefers-reduced-motion and requires zero external video embeds.
 */
export function ExerciseAnimation({
  kind,
  label,
  compact = false,
}: {
  kind: ExerciseAnimationKind;
  label: string;
  compact?: boolean;
}) {
  const reduced = useReducedMotion();
  const loop = reduced
    ? {}
    : {
        repeat: Infinity,
        repeatType: "reverse" as const,
        duration: 1.75,
        ease: "easeInOut" as const,
      };

  const torsoShift =
    kind === "squat" || kind === "lunge" || kind === "calf"
      ? { y: kind === "calf" ? [0, -10] : [0, 18] }
      : kind === "pushup"
        ? { y: [0, 12] }
        : kind === "hinge"
          ? { rotate: [0, 28] }
          : kind === "press" || kind === "triceps"
            ? { y: [0, -14] }
            : kind === "row" || kind === "pulldown"
              ? { y: kind === "pulldown" ? [0, 14] : undefined, x: kind === "row" ? [0, -10] : undefined }
              : kind === "curl"
                ? { rotate: [0, -45] }
                : kind === "lateral" || kind === "fly"
                  ? { rotate: [0, -32] }
                  : kind === "core_flex"
                    ? { rotate: [0, 18] }
                    : kind === "mobility"
                      ? { y: [0, -5, 5] }
                      : {};

  return (
    <div
      className={`relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)] ${
        compact ? "h-24" : "h-44"
      }`}
      role="img"
      aria-label={`Schematische Bewegungsdarstellung: ${label}`}
    >
      <svg viewBox="0 0 220 130" className="h-full w-full max-w-[260px]" fill="none">
        {/* Floor reference line */}
        <line x1="28" y1="108" x2="192" y2="108" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" strokeLinecap="round" />

        {kind === "plank" || kind === "pushup" ? (
          <motion.g
            animate={reduced ? undefined : torsoShift}
            transition={loop}
            stroke="currentColor"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="156" cy="64" r="9" fill="currentColor" fillOpacity="0.18" />
            <line x1="58" y1="86" x2="148" y2="70" />
            <line x1="58" y1="86" x2="48" y2="106" />
            <line x1="142" y1="72" x2="146" y2="106" stroke="var(--form-accent)" />
          </motion.g>
        ) : kind === "core_flex" ? (
          <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="54" y1="100" x2="96" y2="100" />
            <line x1="96" y1="100" x2="112" y2="78" />
            <line x1="112" y1="78" x2="128" y2="102" />
            <motion.g
              style={{ transformOrigin: "72px 100px" }}
              animate={reduced ? undefined : torsoShift}
              transition={loop}
            >
              <line x1="72" y1="100" x2="48" y2="74" stroke="var(--form-accent)" />
              <circle cx="42" cy="64" r="8" fill="currentColor" fillOpacity="0.18" />
            </motion.g>
          </g>
        ) : kind === "lateral" || kind === "fly" ? (
          <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="102" y1="106" x2="96" y2="84" />
            <line x1="118" y1="106" x2="124" y2="84" />
            <circle cx="110" cy="34" r="9.5" fill="currentColor" fillOpacity="0.18" />
            <line x1="110" y1="45" x2="110" y2="84" />
            <motion.g
              style={{ transformOrigin: "102px 50px" }}
              animate={reduced ? undefined : { rotate: [0, 62] }}
              transition={loop}
            >
              <line x1="102" y1="50" x2="84" y2="80" stroke="var(--form-accent)" />
              <circle cx="82" cy="83" r="4.5" fill="var(--form-accent)" stroke="none" />
            </motion.g>
            <motion.g
              style={{ transformOrigin: "118px 50px" }}
              animate={reduced ? undefined : { rotate: [0, -62] }}
              transition={loop}
            >
              <line x1="118" y1="50" x2="136" y2="80" stroke="var(--form-accent)" />
              <circle cx="138" cy="83" r="4.5" fill="var(--form-accent)" stroke="none" />
            </motion.g>
          </g>
        ) : kind === "pulldown" ? (
          <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="65" y1="16" x2="155" y2="16" strokeOpacity="0.35" strokeWidth="3" />
            <line x1="110" y1="58" x2="110" y2="96" />
            <line x1="94" y1="106" x2="110" y2="96" />
            <line x1="126" y1="106" x2="110" y2="96" />
            <circle cx="110" cy="46" r="9" fill="currentColor" fillOpacity="0.18" />
            <motion.g
              animate={reduced ? undefined : { y: [0, 22] }}
              transition={loop}
            >
              <line x1="76" y1="26" x2="144" y2="26" stroke="var(--form-accent)" />
              <line x1="78" y1="26" x2="98" y2="54" strokeOpacity="0.8" />
              <line x1="142" y1="26" x2="122" y2="54" strokeOpacity="0.8" />
            </motion.g>
          </g>
        ) : (
          <g stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Fixed base feet */}
            <line x1="102" y1="106" x2="94" y2="86" />
            <line x1="122" y1="106" x2="128" y2="86" />

            <motion.g
              style={{ transformOrigin: "110px 80px" }}
              animate={reduced ? undefined : torsoShift}
              transition={loop}
            >
              <circle cx="110" cy="36" r="10" fill="currentColor" fillOpacity="0.18" />
              <line x1="110" y1="48" x2="110" y2="82" />
              {kind === "press" || kind === "triceps" ? (
                <>
                  <line x1="88" y1="48" x2="88" y2="24" stroke="var(--form-accent)" />
                  <line x1="132" y1="48" x2="132" y2="24" stroke="var(--form-accent)" />
                  <line x1="88" y1="48" x2="132" y2="48" />
                </>
              ) : kind === "curl" ? (
                <>
                  <line x1="110" y1="54" x2="128" y2="68" />
                  <circle cx="136" cy="54" r="5" fill="var(--form-accent)" stroke="none" />
                </>
              ) : (
                <>
                  <line x1="86" y1="62" x2="134" y2="62" stroke="var(--form-accent)" />
                </>
              )}
            </motion.g>
          </g>
        )}
      </svg>
      {!compact && (
        <span className="absolute bottom-2.5 right-3 text-[11px] text-[var(--form-ink-tertiary)]">
          In-App-Schema · {reduced ? "Statisch" : "Ruhige Führung"}
        </span>
      )}
    </div>
  );
}
