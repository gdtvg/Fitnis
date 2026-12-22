import type {
  EquipmentId,
  ExerciseAnimationKind,
  ExerciseTempo,
  MuscleGroup,
  SubMuscleGroupId,
} from "../types/fitness";

export type MovementPhaseId = "eccentric" | "stretch_pause" | "concentric" | "peak_hold";

export interface MovementPhaseState {
  phaseId: MovementPhaseId;
  phaseLabelDe: string;
  breathingCueDe: string;
  /** 0 = start/extended position, 1 = end-range / target position */
  effort: number;
  /** 0..100 estimated relative muscular tension for visual highlight */
  tensionPct: number;
}

export type EquipmentPropKind =
  | "barbell"
  | "dumbbells"
  | "cables"
  | "machine"
  | "bench_barbell"
  | "bench_dumbbells"
  | "pullup_bar"
  | "bands"
  | "kettlebell"
  | "bodyweight";

export type MuscleHighlightZone =
  | "chest"
  | "back_lat"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "quads"
  | "hamstrings_glutes"
  | "calves"
  | "core"
  | "mobility";

export interface Vec2 {
  x: number;
  y: number;
}

export interface ArticulatedPose {
  head: Vec2;
  neck: Vec2;
  shoulderL: Vec2;
  shoulderR: Vec2;
  elbowL: Vec2;
  elbowR: Vec2;
  wristL: Vec2;
  wristR: Vec2;
  pelvis: Vec2;
  hipL: Vec2;
  hipR: Vec2;
  kneeL: Vec2;
  kneeR: Vec2;
  ankleL: Vec2;
  ankleR: Vec2;
  viewSide: "side" | "front" | "diagonal";
  /** Optional scene geometry in virtual 480x270 canvas space */
  bench?: { x1: number; y1: number; x2: number; y2: number; backrest?: { x1: number; y1: number; x2: number; y2: number } };
  floorY: number;
  cableAnchor?: Vec2;
  pullupBar?: { x1: number; y: number; x2: number };
  machineFrame?: { seatX: number; seatY: number; padX?: number; padY?: number; trackX1: number; trackY1: number; trackX2: number; trackY2: number };
  barLine?: { p1: Vec2; p2: Vec2; radius: number };
  weightsAtWrists?: boolean;
  bandAnchor?: Vec2;
}

function easeInOutSine(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

/**
 * Computes exact anatomical effort & German phase/breathing cue for normalized cycle progress [0..1).
 */
export function computeCycleState(
  cycleProgress: number,
  kind: ExerciseAnimationKind,
  tempo: ExerciseTempo
): MovementPhaseState {
  const p = ((cycleProgress % 1) + 1) % 1;
  const ecc = Math.max(0.5, tempo.eccentricSec);
  const pause = Math.max(0.2, tempo.pauseSec);
  const con = Math.max(0.5, tempo.concentricSec);
  const topPause = Math.max(0.2, tempo.topPauseSec ?? 0.4);
  const total = ecc + pause + con + topPause;

  const t1 = ecc / total;
  const t2 = (ecc + pause) / total;
  const t3 = (ecc + pause + con) / total;

  if (kind === "plank") {
    const breathe = 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
    return {
      phaseId: "peak_hold",
      phaseLabelDe: "Isometrische Rumpfspannung",
      breathingCueDe: breathe > 0.5 ? "Ruhig ausatmen · Core fest" : "Tief einatmen · Becken stabil",
      effort: 0.35 + 0.25 * breathe,
      tensionPct: 86,
    };
  }

  if (kind === "mobility") {
    if (p < t1) {
      const local = easeInOutSine(p / t1);
      return {
        phaseId: "eccentric",
        phaseLabelDe: "Kontrollierte Öffnung",
        breathingCueDe: "Ruhig ausatmen",
        effort: local,
        tensionPct: Math.round(35 + local * 30),
      };
    }
    if (p < t2) {
      return {
        phaseId: "stretch_pause",
        phaseLabelDe: "Endposition halten",
        breathingCueDe: "Tief in die Dehnung atmen",
        effort: 1,
        tensionPct: 68,
      };
    }
    if (p < t3) {
      const local = easeInOutSine((p - t2) / (t3 - t2));
      return {
        phaseId: "concentric",
        phaseLabelDe: "Rückführung",
        breathingCueDe: "Kontrolliert einatmen",
        effort: 1 - local,
        tensionPct: Math.round(65 - local * 30),
      };
    }
    return {
      phaseId: "peak_hold",
      phaseLabelDe: "Ausgangsposition",
      breathingCueDe: "Schultern entspannen",
      effort: 0,
      tensionPct: 30,
    };
  }

  // Push / Pull / Squat / Hinge / Curl / Fly standard hypertrophy cycle:
  // Note: for concentric-first pulls/curls/laterals/flies, 0->1 is lifting/pulling; for squats/hinges/pushups/press, 0->1 is lowering into stretch!
  const isConcentricFirst =
    kind === "curl" ||
    kind === "lateral" ||
    kind === "fly" ||
    kind === "row" ||
    kind === "pulldown" ||
    kind === "triceps" ||
    kind === "calf" ||
    kind === "core_flex";

  if (!isConcentricFirst) {
    // 0 -> 1 is eccentric lowering into deep stretch
    if (p < t1) {
      const local = easeInOutSine(p / t1);
      return {
        phaseId: "eccentric",
        phaseLabelDe: "Exzentrik · Kontrolliert absenken",
        breathingCueDe: "Einatmen & Rumpf stabilisieren",
        effort: local,
        tensionPct: Math.round(45 + local * 45),
      };
    }
    if (p < t2) {
      return {
        phaseId: "stretch_pause",
        phaseLabelDe: "Umkehrpunkt · Maximale Dehnung",
        breathingCueDe: "Spannung kurz halten",
        effort: 1,
        tensionPct: 96,
      };
    }
    if (p < t3) {
      const local = easeInOutSine((p - t2) / (t3 - t2));
      return {
        phaseId: "concentric",
        phaseLabelDe: "Konzentrik · Kraftvoll drücken",
        breathingCueDe: "Kontrolliert ausatmen",
        effort: 1 - local,
        tensionPct: Math.round(92 - local * 38),
      };
    }
    return {
      phaseId: "peak_hold",
      phaseLabelDe: "Ausgangsposition · Kurze Pause",
      breathingCueDe: "Frisch einatmen vor dem nächsten Satzpunkt",
      effort: 0,
      tensionPct: 42,
    };
  }

  // Concentric-first exercises (e.g. curls, rows, pulldowns, laterals, calf raises):
  // Phase order in visual loop: Concentric (0->1) -> Peak Hold (1) -> Controlled Eccentric (1->0) -> Stretch Pause (0)
  const cEnd = con / total;
  const holdEnd = (con + topPause) / total;
  const eccEnd = (con + topPause + ecc) / total;

  if (p < cEnd) {
    const local = easeInOutSine(p / cEnd);
    return {
      phaseId: "concentric",
      phaseLabelDe: "Konzentrik · Zielmuskel anspannen",
      breathingCueDe: "Ausatmen bei der Belastung",
      effort: local,
      tensionPct: Math.round(52 + local * 46),
    };
  }
  if (p < holdEnd) {
    return {
      phaseId: "peak_hold",
      phaseLabelDe: "Spitzenkontraktion · Kurz halten",
      breathingCueDe: "Zielmuskel bewusst ansteuern",
      effort: 1,
      tensionPct: 98,
    };
  }
  if (p < eccEnd) {
    const local = easeInOutSine((p - holdEnd) / (eccEnd - holdEnd));
    return {
      phaseId: "eccentric",
      phaseLabelDe: "Exzentrik · Langsam ablassen",
      breathingCueDe: "Ruhig einatmen",
      effort: 1 - local,
      tensionPct: Math.round(90 - local * 32),
    };
  }
  return {
    phaseId: "stretch_pause",
    phaseLabelDe: "Dehnung · Volle Länge",
    breathingCueDe: "Kein Schwung aus dem Umkehrpunkt",
    effort: 0,
    tensionPct: 64,
  };
}

export function resolveEquipmentProp(
  equipment: EquipmentId[],
  kind: ExerciseAnimationKind
): EquipmentPropKind {
  const has = (id: EquipmentId) => equipment.includes(id);
  if (has("cables")) return "cables";
  if (has("machines")) return "machine";
  if (has("pullup_bar")) return "pullup_bar";
  if (has("bench") && has("barbell")) return "bench_barbell";
  if (has("bench") && has("dumbbells")) return "bench_dumbbells";
  if (has("barbell")) return "barbell";
  if (has("dumbbells")) return "dumbbells";
  if (has("kettlebell")) return "kettlebell";
  if (has("resistance_bands")) return "bands";
  if (kind === "press" && has("bench")) return "bench_dumbbells";
  return "bodyweight";
}

export function resolveMuscleHighlightZone(
  primaryMuscle: MuscleGroup,
  subMuscles: SubMuscleGroupId[],
  kind: ExerciseAnimationKind
): MuscleHighlightZone {
  if (kind === "mobility" || primaryMuscle === "Mobilität") return "mobility";
  if (primaryMuscle === "Brust") return "chest";
  if (primaryMuscle === "Rücken") return "back_lat";
  if (primaryMuscle === "Schultern") return "shoulders";
  if (primaryMuscle === "Core") return "core";
  if (primaryMuscle === "Arme") {
    if (subMuscles.includes("arms_triceps") || kind === "triceps") return "triceps";
    return "biceps";
  }
  if (subMuscles.includes("legs_calves") || kind === "calf") return "calves";
  if (
    subMuscles.includes("legs_hamstrings") ||
    subMuscles.includes("legs_glutes") ||
    kind === "hinge"
  ) {
    return "hamstrings_glutes";
  }
  return "quads";
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/**
 * Generates an anatomically coherent articulated rig pose in 480x270 virtual viewport coordinates.
 */
export function computeSkeletonPose(
  kind: ExerciseAnimationKind,
  effort: number,
  prop: EquipmentPropKind
): ArticulatedPose {
  const e = Math.max(0, Math.min(1, effort));
  const floorY = 232;

  switch (kind) {
    case "squat": {
      const ankle = { x: 235, y: floorY - 6 };
      const kneeStart = { x: 242, y: 176 };
      const kneeEnd = { x: 268, y: 184 };
      const hipStart = { x: 232, y: 126 };
      const hipEnd = { x: 196, y: 178 };
      const shoulderStart = { x: 240, y: 66 };
      const shoulderEnd = { x: 232, y: 120 };

      const knee = lerpVec(kneeStart, kneeEnd, e);
      const hip = lerpVec(hipStart, hipEnd, e);
      const shoulder = lerpVec(shoulderStart, shoulderEnd, e);
      const neck = { x: shoulder.x + 2, y: shoulder.y - 10 };
      const head = { x: neck.x + 4, y: neck.y - 15 };
      const wrist =
        prop === "barbell"
          ? { x: shoulder.x - 4, y: shoulder.y + 2 }
          : { x: shoulder.x + 20, y: shoulder.y + 26 };
      const elbow = { x: lerp(shoulder.x, wrist.x, 0.45) - 10, y: lerp(shoulder.y, wrist.y, 0.5) + 12 };

      return {
        viewSide: "side",
        floorY,
        head,
        neck,
        shoulderL: shoulder,
        shoulderR: { x: shoulder.x + 6, y: shoulder.y + 2 },
        elbowL: elbow,
        elbowR: { x: elbow.x + 6, y: elbow.y + 2 },
        wristL: wrist,
        wristR: { x: wrist.x + 6, y: wrist.y + 2 },
        pelvis: hip,
        hipL: hip,
        hipR: { x: hip.x + 6, y: hip.y + 2 },
        kneeL: knee,
        kneeR: { x: knee.x + 6, y: knee.y + 2 },
        ankleL: ankle,
        ankleR: { x: ankle.x + 8, y: ankle.y },
        barLine:
          prop === "barbell"
            ? {
                p1: { x: shoulder.x - 28, y: shoulder.y - 2 },
                p2: { x: shoulder.x + 18, y: shoulder.y - 2 },
                radius: 13,
              }
            : undefined,
        weightsAtWrists: prop === "dumbbells" || prop === "kettlebell",
        machineFrame:
          prop === "machine"
            ? {
                seatX: hip.x - 16,
                seatY: hip.y + 8,
                trackX1: 205,
                trackY1: 72,
                trackX2: 266,
                trackY2: 224,
              }
            : undefined,
      };
    }

    case "lunge": {
      const drop = lerp(0, 44, e);
      const frontAnkle = { x: 288, y: floorY - 6 };
      const backAnkle = { x: 174, y: floorY - 12 };
      const frontKnee = lerpVec({ x: 280, y: 180 }, { x: 294, y: 184 }, e);
      const backKnee = lerpVec({ x: 188, y: 184 }, { x: 196, y: floorY - 16 }, e);
      const hip = { x: 230, y: 128 + drop };
      const shoulder = { x: 236, y: 68 + drop };
      const neck = { x: shoulder.x + 2, y: shoulder.y - 10 };
      const head = { x: neck.x + 3, y: neck.y - 14 };
      const wristL = { x: shoulder.x - 6, y: hip.y + 18 };
      const wristR = { x: shoulder.x + 14, y: hip.y + 18 };

      return {
        viewSide: "side",
        floorY,
        head,
        neck,
        shoulderL: shoulder,
        shoulderR: { x: shoulder.x + 6, y: shoulder.y },
        elbowL: { x: shoulder.x - 4, y: (shoulder.y + wristL.y) / 2 },
        elbowR: { x: shoulder.x + 10, y: (shoulder.y + wristR.y) / 2 },
        wristL,
        wristR,
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: frontKnee,
        kneeR: backKnee,
        ankleL: frontAnkle,
        ankleR: backAnkle,
        weightsAtWrists: prop === "dumbbells" || prop === "kettlebell",
      };
    }

    case "hinge": {
      const ankle = { x: 242, y: floorY - 6 };
      const knee = lerpVec({ x: 244, y: 178 }, { x: 236, y: 182 }, e);
      const hip = lerpVec({ x: 234, y: 124 }, { x: 198, y: 132 }, e);
      const shoulder = lerpVec({ x: 240, y: 64 }, { x: 288, y: 114 }, e);
      const neck = lerpVec({ x: 242, y: 54 }, { x: 298, y: 110 }, e);
      const head = lerpVec({ x: 244, y: 40 }, { x: 311, y: 105 }, e);
      const wrist = { x: shoulder.x - 4, y: lerp(136, 194, e) };

      return {
        viewSide: "side",
        floorY,
        head,
        neck,
        shoulderL: shoulder,
        shoulderR: { x: shoulder.x + 4, y: shoulder.y + 2 },
        elbowL: { x: shoulder.x - 2, y: (shoulder.y + wrist.y) / 2 },
        elbowR: { x: shoulder.x + 2, y: (shoulder.y + wrist.y) / 2 },
        wristL: wrist,
        wristR: { x: wrist.x + 6, y: wrist.y },
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: knee,
        kneeR: { x: knee.x + 6, y: knee.y },
        ankleL: ankle,
        ankleR: { x: ankle.x + 6, y: ankle.y },
        barLine:
          prop === "barbell"
            ? { p1: { x: wrist.x - 16, y: wrist.y }, p2: { x: wrist.x + 18, y: wrist.y }, radius: 13 }
            : undefined,
        weightsAtWrists: prop === "dumbbells" || prop === "kettlebell",
      };
    }

    case "pushup": {
      const ankle = { x: 118, y: floorY - 8 };
      const wrist = { x: 332, y: floorY - 6 };
      const shoulder = lerpVec({ x: 326, y: 142 }, { x: 330, y: 192 }, e);
      const hip = lerpVec({ x: 222, y: 178 }, { x: 226, y: 204 }, e);
      const knee = lerpVec({ x: 170, y: 198 }, { x: 172, y: 214 }, e);
      const elbow = lerpVec({ x: 328, y: 184 }, { x: 306, y: 198 }, e);
      const neck = { x: shoulder.x + 14, y: shoulder.y - 6 };
      const head = { x: neck.x + 15, y: neck.y - 4 };

      return {
        viewSide: "side",
        floorY,
        head,
        neck,
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: elbow,
        wristL: wrist,
        wristR: wrist,
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: knee,
        kneeR: knee,
        ankleL: ankle,
        ankleR: ankle,
      };
    }

    case "plank": {
      const sway = (e - 0.5) * 4;
      const ankle = { x: 116, y: floorY - 8 };
      const elbow = { x: 324, y: floorY - 8 };
      const wrist = { x: 356, y: floorY - 8 };
      const shoulder = { x: 322, y: 174 + sway };
      const hip = { x: 220, y: 188 + sway };
      const knee = { x: 168, y: 206 + sway * 0.5 };
      const neck = { x: shoulder.x + 14, y: shoulder.y - 4 };
      const head = { x: neck.x + 14, y: neck.y + 2 };

      return {
        viewSide: "side",
        floorY,
        head,
        neck,
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: elbow,
        wristL: wrist,
        wristR: wrist,
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: knee,
        kneeR: knee,
        ankleL: ankle,
        ankleR: ankle,
      };
    }

    case "press": {
      // If bench prop -> bench press posture; otherwise standing/seated overhead press
      if (prop === "bench_barbell" || prop === "bench_dumbbells" || prop === "machine") {
        const hip = { x: 274, y: 178 };
        const shoulder = { x: 196, y: 172 };
        const head = { x: 166, y: 166 };
        const neck = { x: 182, y: 170 };
        const knee = { x: 318, y: 182 };
        const ankle = { x: 324, y: floorY - 6 };
        const wrist = lerpVec({ x: 206, y: 102 }, { x: 202, y: 158 }, e);
        const elbow = lerpVec({ x: 202, y: 136 }, { x: 194, y: 188 }, e);

        return {
          viewSide: "side",
          floorY,
          head,
          neck,
          shoulderL: shoulder,
          shoulderR: shoulder,
          elbowL: elbow,
          elbowR: elbow,
          wristL: wrist,
          wristR: wrist,
          pelvis: hip,
          hipL: hip,
          hipR: hip,
          kneeL: knee,
          kneeR: knee,
          ankleL: ankle,
          ankleR: ankle,
          bench: { x1: 162, y1: 182, x2: 292, y2: 182 },
          barLine:
            prop === "bench_barbell"
              ? { p1: { x: wrist.x - 18, y: wrist.y }, p2: { x: wrist.x + 18, y: wrist.y }, radius: 13 }
              : undefined,
          weightsAtWrists: prop === "bench_dumbbells",
          machineFrame:
            prop === "machine"
              ? { seatX: 220, seatY: 186, trackX1: 206, trackY1: 96, trackX2: 202, trackY2: 164 }
              : undefined,
        };
      }

      // Standing Overhead Press (front view)
      const head = { x: 240, y: 74 };
      const neck = { x: 240, y: 90 };
      const shoulderL = { x: 214, y: 98 };
      const shoulderR = { x: 266, y: 98 };
      const wristL = lerpVec({ x: 206, y: 42 }, { x: 202, y: 92 }, e);
      const wristR = lerpVec({ x: 274, y: 42 }, { x: 278, y: 92 }, e);
      const elbowL = lerpVec({ x: 202, y: 70 }, { x: 188, y: 118 }, e);
      const elbowR = lerpVec({ x: 278, y: 70 }, { x: 292, y: 118 }, e);

      return {
        viewSide: "front",
        floorY,
        head,
        neck,
        shoulderL,
        shoulderR,
        elbowL,
        elbowR,
        wristL,
        wristR,
        pelvis: { x: 240, y: 152 },
        hipL: { x: 224, y: 152 },
        hipR: { x: 256, y: 152 },
        kneeL: { x: 222, y: 192 },
        kneeR: { x: 258, y: 192 },
        ankleL: { x: 220, y: floorY - 6 },
        ankleR: { x: 260, y: floorY - 6 },
        barLine: prop === "barbell" ? { p1: wristL, p2: wristR, radius: 11 } : undefined,
        weightsAtWrists: prop === "dumbbells" || prop === "kettlebell",
        bandAnchor: prop === "bands" ? { x: 240, y: floorY - 6 } : undefined,
      };
    }

    case "fly": {
      // Front-diagonal chest fly / cable crossover
      const shoulderL = { x: 214, y: 86 };
      const shoulderR = { x: 266, y: 86 };
      const wristL = lerpVec({ x: 146, y: 94 }, { x: 232, y: 102 }, e);
      const wristR = lerpVec({ x: 334, y: 94 }, { x: 248, y: 102 }, e);
      const elbowL = lerpVec({ x: 178, y: 98 }, { x: 212, y: 108 }, e);
      const elbowR = lerpVec({ x: 302, y: 98 }, { x: 268, y: 108 }, e);

      return {
        viewSide: "front",
        floorY,
        head: { x: 240, y: 58 },
        neck: { x: 240, y: 76 },
        shoulderL,
        shoulderR,
        elbowL,
        elbowR,
        wristL,
        wristR,
        pelvis: { x: 240, y: 148 },
        hipL: { x: 224, y: 148 },
        hipR: { x: 256, y: 148 },
        kneeL: { x: 222, y: 190 },
        kneeR: { x: 258, y: 190 },
        ankleL: { x: 220, y: floorY - 6 },
        ankleR: { x: 260, y: floorY - 6 },
        cableAnchor: prop === "cables" ? { x: 96, y: 82 } : undefined,
        bandAnchor: prop === "bands" ? { x: 120, y: 90 } : undefined,
        weightsAtWrists: prop === "dumbbells" || prop === "bench_dumbbells",
      };
    }

    case "row": {
      const seated = prop === "cables" || prop === "machine";
      if (seated) {
        const hip = { x: 274, y: 186 };
        const shoulder = lerpVec({ x: 256, y: 124 }, { x: 280, y: 120 }, e);
        const wrist = lerpVec({ x: 172, y: 132 }, { x: 248, y: 152 }, e);
        const elbow = lerpVec({ x: 212, y: 132 }, { x: 302, y: 150 }, e);
        return {
          viewSide: "side",
          floorY,
          head: { x: shoulder.x, y: shoulder.y - 22 },
          neck: { x: shoulder.x, y: shoulder.y - 10 },
          shoulderL: shoulder,
          shoulderR: shoulder,
          elbowL: elbow,
          elbowR: elbow,
          wristL: wrist,
          wristR: wrist,
          pelvis: hip,
          hipL: hip,
          hipR: hip,
          kneeL: { x: 212, y: 190 },
          kneeR: { x: 216, y: 190 },
          ankleL: { x: 162, y: 196 },
          ankleR: { x: 166, y: 196 },
          bench: { x1: 244, y1: 196, x2: 304, y2: 196 },
          cableAnchor: { x: 112, y: 132 },
        };
      }

      // Bent-over Barbell / Dumbbell Row
      const hip = { x: 214, y: 134 };
      const shoulder = { x: 276, y: 112 };
      const wrist = lerpVec({ x: 274, y: 184 }, { x: 248, y: 136 }, e);
      const elbow = lerpVec({ x: 274, y: 148 }, { x: 244, y: 92 }, e);
      return {
        viewSide: "side",
        floorY,
        head: { x: 308, y: 102 },
        neck: { x: 292, y: 108 },
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: elbow,
        wristL: wrist,
        wristR: wrist,
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: { x: 230, y: 182 },
        kneeR: { x: 236, y: 182 },
        ankleL: { x: 232, y: floorY - 6 },
        ankleR: { x: 238, y: floorY - 6 },
        barLine:
          prop === "barbell"
            ? { p1: { x: wrist.x - 16, y: wrist.y }, p2: { x: wrist.x + 16, y: wrist.y }, radius: 12 }
            : undefined,
        weightsAtWrists: prop === "dumbbells" || prop === "kettlebell",
        bandAnchor: prop === "bands" ? { x: 234, y: floorY - 6 } : undefined,
      };
    }

    case "pulldown": {
      if (prop === "pullup_bar") {
        // Pull-up: wrists fixed on overhead bar, body pulls upward
        const lift = lerp(0, 48, e);
        const wristL = { x: 204, y: 38 };
        const wristR = { x: 276, y: 38 };
        const shoulderL = { x: 214, y: 110 - lift };
        const shoulderR = { x: 266, y: 110 - lift };
        const elbowL = lerpVec({ x: 204, y: 74 }, { x: 186, y: 102 - lift * 0.4 }, e);
        const elbowR = lerpVec({ x: 276, y: 74 }, { x: 294, y: 102 - lift * 0.4 }, e);
        return {
          viewSide: "front",
          floorY,
          head: { x: 240, y: 84 - lift },
          neck: { x: 240, y: 100 - lift },
          shoulderL,
          shoulderR,
          elbowL,
          elbowR,
          wristL,
          wristR,
          pelvis: { x: 240, y: 164 - lift },
          hipL: { x: 226, y: 164 - lift },
          hipR: { x: 254, y: 164 - lift },
          kneeL: { x: 224, y: 200 - lift * 0.8 },
          kneeR: { x: 256, y: 200 - lift * 0.8 },
          ankleL: { x: 230, y: 226 - lift * 0.7 },
          ankleR: { x: 250, y: 226 - lift * 0.7 },
          pullupBar: { x1: 160, y: 38, x2: 320 },
        };
      }

      // Seated Lat Pulldown
      const wristL = lerpVec({ x: 194, y: 52 }, { x: 198, y: 104 }, e);
      const wristR = lerpVec({ x: 286, y: 52 }, { x: 282, y: 104 }, e);
      const elbowL = lerpVec({ x: 202, y: 84 }, { x: 188, y: 136 }, e);
      const elbowR = lerpVec({ x: 278, y: 84 }, { x: 292, y: 136 }, e);
      return {
        viewSide: "front",
        floorY,
        head: { x: 240, y: 84 },
        neck: { x: 240, y: 100 },
        shoulderL: { x: 214, y: 110 },
        shoulderR: { x: 266, y: 110 },
        elbowL,
        elbowR,
        wristL,
        wristR,
        pelvis: { x: 240, y: 174 },
        hipL: { x: 224, y: 174 },
        hipR: { x: 256, y: 174 },
        kneeL: { x: 216, y: 186 },
        kneeR: { x: 264, y: 186 },
        ankleL: { x: 216, y: floorY - 6 },
        ankleR: { x: 264, y: floorY - 6 },
        barLine: { p1: wristL, p2: wristR, radius: 4 },
        cableAnchor: { x: 240, y: 24 },
      };
    }

    case "lateral": {
      const wristL = lerpVec({ x: 202, y: 146 }, { x: 144, y: 88 }, e);
      const wristR = lerpVec({ x: 278, y: 146 }, { x: 336, y: 88 }, e);
      const elbowL = lerpVec({ x: 206, y: 118 }, { x: 178, y: 86 }, e);
      const elbowR = lerpVec({ x: 274, y: 118 }, { x: 302, y: 86 }, e);
      return {
        viewSide: "front",
        floorY,
        head: { x: 240, y: 60 },
        neck: { x: 240, y: 76 },
        shoulderL: { x: 214, y: 86 },
        shoulderR: { x: 266, y: 86 },
        elbowL,
        elbowR,
        wristL,
        wristR,
        pelvis: { x: 240, y: 148 },
        hipL: { x: 224, y: 148 },
        hipR: { x: 256, y: 148 },
        kneeL: { x: 222, y: 190 },
        kneeR: { x: 258, y: 190 },
        ankleL: { x: 220, y: floorY - 6 },
        ankleR: { x: 260, y: floorY - 6 },
        weightsAtWrists: prop !== "cables" && prop !== "bands",
        cableAnchor: prop === "cables" ? { x: 196, y: floorY - 8 } : undefined,
        bandAnchor: prop === "bands" ? { x: 240, y: floorY - 6 } : undefined,
      };
    }

    case "curl": {
      const shoulder = { x: 230, y: 78 };
      const elbow = { x: 234, y: 122 };
      const wrist = lerpVec({ x: 244, y: 164 }, { x: 252, y: 84 }, e);
      return {
        viewSide: "side",
        floorY,
        head: { x: 234, y: 50 },
        neck: { x: 232, y: 66 },
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: elbow,
        wristL: wrist,
        wristR: wrist,
        pelvis: { x: 228, y: 136 },
        hipL: { x: 228, y: 136 },
        hipR: { x: 228, y: 136 },
        kneeL: { x: 232, y: 184 },
        kneeR: { x: 238, y: 184 },
        ankleL: { x: 232, y: floorY - 6 },
        ankleR: { x: 238, y: floorY - 6 },
        barLine:
          prop === "barbell"
            ? { p1: { x: wrist.x - 14, y: wrist.y }, p2: { x: wrist.x + 14, y: wrist.y }, radius: 10 }
            : undefined,
        weightsAtWrists: prop === "dumbbells" || prop === "bench_dumbbells",
        cableAnchor: prop === "cables" ? { x: 298, y: floorY - 12 } : undefined,
        bandAnchor: prop === "bands" ? { x: 236, y: floorY - 6 } : undefined,
      };
    }

    case "triceps": {
      const shoulder = { x: 226, y: 78 };
      const elbow = { x: 236, y: 118 };
      const wrist = lerpVec({ x: 274, y: 104 }, { x: 266, y: 158 }, e);
      return {
        viewSide: "side",
        floorY,
        head: { x: 234, y: 50 },
        neck: { x: 230, y: 66 },
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: elbow,
        wristL: wrist,
        wristR: wrist,
        pelvis: { x: 224, y: 136 },
        hipL: { x: 224, y: 136 },
        hipR: { x: 224, y: 136 },
        kneeL: { x: 230, y: 184 },
        kneeR: { x: 236, y: 184 },
        ankleL: { x: 230, y: floorY - 6 },
        ankleR: { x: 236, y: floorY - 6 },
        cableAnchor: prop === "cables" || prop === "bands" ? { x: 292, y: 34 } : undefined,
        weightsAtWrists: prop === "dumbbells",
      };
    }

    case "calf": {
      const lift = lerp(0, 18, e);
      return {
        viewSide: "side",
        floorY,
        head: { x: 236, y: 50 - lift },
        neck: { x: 236, y: 66 - lift },
        shoulderL: { x: 234, y: 78 - lift },
        shoulderR: { x: 238, y: 78 - lift },
        elbowL: { x: 234, y: 114 - lift },
        elbowR: { x: 238, y: 114 - lift },
        wristL: { x: 240, y: 146 - lift },
        wristR: { x: 244, y: 146 - lift },
        pelvis: { x: 234, y: 136 - lift },
        hipL: { x: 234, y: 136 - lift },
        hipR: { x: 234, y: 136 - lift },
        kneeL: { x: 238, y: 182 - lift * 0.9 },
        kneeR: { x: 242, y: 182 - lift * 0.9 },
        ankleL: { x: 236, y: floorY - 12 - lift * 0.65 },
        ankleR: { x: 242, y: floorY - 12 - lift * 0.65 },
        weightsAtWrists: prop === "dumbbells" || prop === "kettlebell",
      };
    }

    case "core_flex": {
      // Floor crunch / hanging knee raise hybrid
      const hip = { x: 204, y: floorY - 10 };
      const knee = { x: 256, y: floorY - 50 };
      const ankle = { x: 294, y: floorY - 10 };
      const shoulder = lerpVec({ x: 146, y: floorY - 12 }, { x: 178, y: floorY - 54 }, e);
      const neck = lerpVec({ x: 134, y: floorY - 14 }, { x: 170, y: floorY - 64 }, e);
      const head = lerpVec({ x: 120, y: floorY - 16 }, { x: 164, y: floorY - 76 }, e);
      const elbow = { x: shoulder.x + 8, y: shoulder.y - 16 };
      const wrist = { x: head.x + 8, y: head.y - 2 };

      return {
        viewSide: "side",
        floorY,
        head,
        neck,
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: elbow,
        wristL: wrist,
        wristR: wrist,
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: knee,
        kneeR: knee,
        ankleL: ankle,
        ankleR: ankle,
      };
    }

    case "mobility":
    default: {
      // Thoracic open-book / world's greatest stretch rotation
      const hip = { x: 210, y: 174 };
      const shoulder = { x: 256, y: 146 };
      const wristReach = lerpVec({ x: 288, y: 184 }, { x: 254, y: 74 }, e);
      const elbow = { x: lerp(shoulder.x, wristReach.x, 0.5), y: lerp(shoulder.y, wristReach.y, 0.5) };
      return {
        viewSide: "side",
        floorY,
        head: { x: 274, y: 128 - e * 6 },
        neck: { x: 264, y: 138 },
        shoulderL: shoulder,
        shoulderR: shoulder,
        elbowL: elbow,
        elbowR: { x: 266, y: 186 },
        wristL: wristReach,
        wristR: { x: 270, y: floorY - 6 },
        pelvis: hip,
        hipL: hip,
        hipR: hip,
        kneeL: { x: 282, y: 186 },
        kneeR: { x: 172, y: floorY - 12 },
        ankleL: { x: 288, y: floorY - 6 },
        ankleR: { x: 134, y: floorY - 8 },
      };
    }
  }
}
