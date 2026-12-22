import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SegmentedControl } from "@lenso/ui";
import { Crosshair, Gauge, Pause, Play, RotateCcw } from "lucide-react";
import type { ExerciseDefinition } from "@/src/types/fitness";
import { getExerciseMediaMeta } from "@/src/data/exercise-media";
import {
  computeCycleState,
  computeSkeletonPose,
  resolveEquipmentProp,
  resolveMuscleHighlightZone,
  type ArticulatedPose,
  type MuscleHighlightZone,
  type Vec2,
} from "@/src/lib/live-player-kinematics";

interface LiveExercisePlayerProps {
  exercise: ExerciseDefinition;
  compact?: boolean;
  autoPlay?: boolean;
}

const SPEED_OPTIONS = [0.5, 1, 1.5] as const;
type PlaybackSpeed = (typeof SPEED_OPTIONS)[number];

const VIRTUAL_W = 480;
const VIRTUAL_H = 270;

function drawSegment(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  width: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function drawJoint(ctx: CanvasRenderingContext2D, p: Vec2, r: number, fill: string, stroke?: string) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawMuscleGlow(
  ctx: CanvasRenderingContext2D,
  pose: ArticulatedPose,
  zone: MuscleHighlightZone,
  tensionPct: number,
  accentColor: string
) {
  const alpha = Math.max(0.18, Math.min(0.62, 0.16 + (tensionPct / 100) * 0.46));
  const midShoulder: Vec2 = {
    x: (pose.shoulderL.x + pose.shoulderR.x) / 2,
    y: (pose.shoulderL.y + pose.shoulderR.y) / 2,
  };

  const targets: Array<{ p: Vec2; rx: number; ry: number }> = [];
  switch (zone) {
    case "chest":
      targets.push({ p: { x: midShoulder.x, y: midShoulder.y + 10 }, rx: 22, ry: 14 });
      break;
    case "back_lat":
      targets.push({
        p: { x: (midShoulder.x + pose.pelvis.x) / 2, y: (midShoulder.y + pose.pelvis.y) / 2 - 4 },
        rx: 20,
        ry: 22,
      });
      break;
    case "shoulders":
      targets.push({ p: pose.shoulderL, rx: 14, ry: 13 });
      if (pose.viewSide === "front") targets.push({ p: pose.shoulderR, rx: 14, ry: 13 });
      break;
    case "biceps":
    case "triceps":
      targets.push({
        p: { x: (pose.shoulderL.x + pose.elbowL.x) / 2, y: (pose.shoulderL.y + pose.elbowL.y) / 2 },
        rx: 12,
        ry: 14,
      });
      if (pose.viewSide === "front") {
        targets.push({
          p: { x: (pose.shoulderR.x + pose.elbowR.x) / 2, y: (pose.shoulderR.y + pose.elbowR.y) / 2 },
          rx: 12,
          ry: 14,
        });
      }
      break;
    case "quads":
      targets.push({
        p: { x: (pose.hipL.x + pose.kneeL.x) / 2, y: (pose.hipL.y + pose.kneeL.y) / 2 },
        rx: 15,
        ry: 18,
      });
      if (pose.viewSide === "front") {
        targets.push({
          p: { x: (pose.hipR.x + pose.kneeR.x) / 2, y: (pose.hipR.y + pose.kneeR.y) / 2 },
          rx: 15,
          ry: 18,
        });
      }
      break;
    case "hamstrings_glutes":
      targets.push({ p: pose.pelvis, rx: 16, ry: 14 });
      targets.push({
        p: { x: (pose.hipL.x + pose.kneeL.x) / 2 - 3, y: (pose.hipL.y + pose.kneeL.y) / 2 },
        rx: 13,
        ry: 17,
      });
      break;
    case "calves":
      targets.push({
        p: { x: (pose.kneeL.x + pose.ankleL.x) / 2, y: (pose.kneeL.y + pose.ankleL.y) / 2 },
        rx: 11,
        ry: 16,
      });
      break;
    case "core":
      targets.push({
        p: { x: (midShoulder.x + pose.pelvis.x) / 2, y: (midShoulder.y + pose.pelvis.y) / 2 + 4 },
        rx: 18,
        ry: 14,
      });
      break;
    case "mobility":
    default:
      targets.push({ p: midShoulder, rx: 18, ry: 18 });
      break;
  }

  for (const t of targets) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const grad = ctx.createRadialGradient(t.p.x, t.p.y, 2, t.p.x, t.p.y, Math.max(t.rx, t.ry) * 1.45);
    grad.addColorStop(0, accentColor);
    grad.addColorStop(1, "rgba(10, 132, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(t.p.x, t.p.y, t.rx * 1.4, t.ry * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function LiveExercisePlayer({
  exercise,
  compact = false,
  autoPlay = true,
}: LiveExercisePlayerProps) {
  const media = useMemo(() => getExerciseMediaMeta(exercise.id), [exercise.id]);
  const tempo = useMemo(
    () => media?.tempo ?? { eccentricSec: 2.2, pauseSec: 0.6, concentricSec: 1.4, topPauseSec: 0.4 },
    [media]
  );
  const prop = useMemo(
    () => resolveEquipmentProp(exercise.equipment, exercise.animationKind),
    [exercise.equipment, exercise.animationKind]
  );
  const muscleZone = useMemo(
    () => resolveMuscleHighlightZone(exercise.primaryMuscle, exercise.subMuscles, exercise.animationKind),
    [exercise.primaryMuscle, exercise.subMuscles, exercise.animationKind]
  );

  const hasExternalVideo = Boolean(media?.videoUrl || media?.embedUrl);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [sourceMode, setSourceMode] = useState<"live" | "video">(() =>
    media?.videoUrl || media?.embedUrl ? "video" : "live"
  );

  const prefersReduced =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  const [isPlaying, setIsPlaying] = useState<boolean>(() =>
    prefersReduced ? false : autoPlay
  );
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [hudState, setHudState] = useState(() =>
    computeCycleState(0.25, exercise.animationKind, tempo)
  );
  const [progressPct, setProgressPct] = useState<number>(25);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const progressRef = useRef<number>(0.25);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const speedRef = useRef<PlaybackSpeed>(speed);
  const showGuidesRef = useRef<boolean>(showGuides);
  const lastHudQuantRef = useRef<number>(-1);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    showGuidesRef.current = showGuides;
  }, [showGuides]);

  // Reset cycle & media mode cleanly when switching exercise
  useEffect(() => {
    setVideoFailed(false);
    setVideoReady(false);
    setSourceMode(media?.videoUrl || media?.embedUrl ? "video" : "live");
    progressRef.current = 0.25;
    lastHudQuantRef.current = -1;
    const nextState = computeCycleState(0.25, exercise.animationKind, tempo);
    setHudState(nextState);
    setProgressPct(25);
    if (scrubberRef.current) {
      scrubberRef.current.value = "250";
    }
  }, [exercise.id, exercise.animationKind, media?.embedUrl, media?.videoUrl, tempo]);

  const drawFrame = useCallback(
    (cycleProgress: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
      const targetW = VIRTUAL_W * dpr;
      const targetH = VIRTUAL_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const style = typeof window !== "undefined" ? getComputedStyle(canvas) : null;
      const inkPrimary = style?.getPropertyValue("--form-ink-primary").trim() || "#f5f5f7";
      const inkSecondary = style?.getPropertyValue("--form-ink-secondary").trim() || "#a1a1a6";
      const inkTertiary = style?.getPropertyValue("--form-ink-tertiary").trim() || "#6e6e73";
      const accent = style?.getPropertyValue("--form-accent").trim() || "#0a84ff";
      const surface1 = style?.getPropertyValue("--form-surface-1").trim() || "#1c1c1e";
      const borderCol = style?.getPropertyValue("--form-border").trim() || "rgba(255,255,255,0.12)";

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, VIRTUAL_W, VIRTUAL_H);

      const cycle = computeCycleState(cycleProgress, exercise.animationKind, tempo);
      const pose = computeSkeletonPose(exercise.animationKind, cycle.effort, prop);

      // Subtle architectural grid & studio floor
      ctx.save();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1;
      if (showGuidesRef.current) {
        for (let gx = 80; gx <= 400; gx += 80) {
          ctx.beginPath();
          ctx.globalAlpha = 0.35;
          ctx.moveTo(gx, 32);
          ctx.lineTo(gx, pose.floorY);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, pose.floorY);
      ctx.lineTo(VIRTUAL_W - 42, pose.floorY);
      ctx.stroke();
      ctx.restore();

      // Static equipment scenery (bench, pullup bar, machine rack, cable pulley)
      if (pose.bench) {
        drawSegment(
          ctx,
          { x: pose.bench.x1, y: pose.bench.y1 },
          { x: pose.bench.x2, y: pose.bench.y2 },
          9,
          inkTertiary
        );
        drawSegment(
          ctx,
          { x: pose.bench.x1 + 14, y: pose.bench.y1 + 3 },
          { x: pose.bench.x1 + 14, y: pose.floorY },
          4,
          inkTertiary
        );
        drawSegment(
          ctx,
          { x: pose.bench.x2 - 14, y: pose.bench.y2 + 3 },
          { x: pose.bench.x2 - 14, y: pose.floorY },
          4,
          inkTertiary
        );
      }

      if (pose.pullupBar) {
        drawSegment(
          ctx,
          { x: pose.pullupBar.x1, y: pose.pullupBar.y },
          { x: pose.pullupBar.x1, y: pose.floorY },
          3.5,
          borderCol
        );
        drawSegment(
          ctx,
          { x: pose.pullupBar.x2, y: pose.pullupBar.y },
          { x: pose.pullupBar.x2, y: pose.floorY },
          3.5,
          borderCol
        );
        drawSegment(
          ctx,
          { x: pose.pullupBar.x1 - 8, y: pose.pullupBar.y },
          { x: pose.pullupBar.x2 + 8, y: pose.pullupBar.y },
          5,
          inkSecondary
        );
      }

      if (pose.machineFrame) {
        drawSegment(
          ctx,
          { x: pose.machineFrame.trackX1, y: pose.machineFrame.trackY1 },
          { x: pose.machineFrame.trackX2, y: pose.machineFrame.trackY2 },
          3,
          borderCol
        );
        drawJoint(ctx, { x: pose.machineFrame.seatX, y: pose.machineFrame.seatY }, 5, inkTertiary);
      }

      // Cable or resistance band tension lines
      if (pose.cableAnchor) {
        drawJoint(ctx, pose.cableAnchor, 5, inkTertiary, accent);
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(pose.cableAnchor.x, pose.cableAnchor.y);
        ctx.lineTo(pose.wristL.x, pose.wristL.y);
        if (pose.viewSide === "front") {
          ctx.moveTo(pose.cableAnchor.x, pose.cableAnchor.y);
          ctx.lineTo(pose.wristR.x, pose.wristR.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (pose.bandAnchor) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pose.bandAnchor.x, pose.bandAnchor.y);
        ctx.lineTo(pose.wristL.x, pose.wristL.y);
        if (pose.viewSide === "front") {
          ctx.moveTo(pose.bandAnchor.x, pose.bandAnchor.y);
          ctx.lineTo(pose.wristR.x, pose.wristR.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Active target muscle region glow
      drawMuscleGlow(ctx, pose, muscleZone, cycle.tensionPct, accent);

      // Far-side limbs (slightly softer opacity in side view for depth separation)
      if (pose.viewSide === "side") {
        ctx.save();
        ctx.globalAlpha = 0.52;
        drawSegment(ctx, pose.hipR, pose.kneeR, 9, inkSecondary);
        drawSegment(ctx, pose.kneeR, pose.ankleR, 7.5, inkSecondary);
        drawSegment(ctx, pose.shoulderR, pose.elbowR, 7.5, inkSecondary);
        drawSegment(ctx, pose.elbowR, pose.wristR, 6.5, inkSecondary);
        ctx.restore();
      }

      // Torso & neck
      const shoulderMid: Vec2 = {
        x: (pose.shoulderL.x + pose.shoulderR.x) / 2,
        y: (pose.shoulderL.y + pose.shoulderR.y) / 2,
      };
      if (pose.viewSide === "front") {
        drawSegment(ctx, pose.shoulderL, pose.shoulderR, 10, inkPrimary);
        drawSegment(ctx, pose.hipL, pose.hipR, 9.5, inkPrimary);
        drawSegment(ctx, shoulderMid, pose.pelvis, 13, inkPrimary);
      } else {
        drawSegment(ctx, shoulderMid, pose.pelvis, 12.5, inkPrimary);
      }
      drawSegment(ctx, shoulderMid, pose.neck, 6, inkPrimary);

      // Head
      drawJoint(ctx, pose.head, 11.5, surface1, inkPrimary);

      // Near legs / both front legs
      drawSegment(ctx, pose.hipL, pose.kneeL, 9.5, inkPrimary);
      drawSegment(ctx, pose.kneeL, pose.ankleL, 8, inkPrimary);
      if (pose.viewSide === "front") {
        drawSegment(ctx, pose.hipR, pose.kneeR, 9.5, inkPrimary);
        drawSegment(ctx, pose.kneeR, pose.ankleR, 8, inkPrimary);
      }

      // Feet ground anchors
      drawSegment(
        ctx,
        pose.ankleL,
        { x: pose.ankleL.x + (pose.viewSide === "front" ? -6 : 14), y: pose.ankleL.y + 4 },
        5.5,
        inkPrimary
      );
      if (pose.viewSide === "front") {
        drawSegment(
          ctx,
          pose.ankleR,
          { x: pose.ankleR.x + 6, y: pose.ankleR.y + 4 },
          5.5,
          inkPrimary
        );
      }

      // Near arms / both front arms
      drawSegment(ctx, pose.shoulderL, pose.elbowL, 8, inkPrimary);
      drawSegment(ctx, pose.elbowL, pose.wristL, 7, inkPrimary);
      if (pose.viewSide === "front") {
        drawSegment(ctx, pose.shoulderR, pose.elbowR, 8, inkPrimary);
        drawSegment(ctx, pose.elbowR, pose.wristR, 7, inkPrimary);
      }

      // Foreground loaded weights / barbells
      if (pose.barLine) {
        drawSegment(ctx, pose.barLine.p1, pose.barLine.p2, 4.5, accent);
        drawJoint(ctx, pose.barLine.p1, pose.barLine.radius, surface1, accent);
        drawJoint(ctx, pose.barLine.p2, pose.barLine.radius, surface1, accent);
      }

      if (pose.weightsAtWrists || (prop === "machine" && !pose.barLine)) {
        drawJoint(ctx, pose.wristL, prop === "machine" ? 6 : 7.5, accent, surface1);
        if (pose.viewSide === "front") {
          drawJoint(ctx, pose.wristR, prop === "machine" ? 6 : 7.5, accent, surface1);
        }
      }

      // Optional biomechanical joint & force-vector overlay
      if (showGuidesRef.current) {
        const guideJoints = [
          pose.shoulderL,
          pose.elbowL,
          pose.wristL,
          pose.pelvis,
          pose.kneeL,
          pose.ankleL,
        ];
        for (const gj of guideJoints) {
          drawJoint(ctx, gj, 3.2, surface1, accent);
        }
      }

      ctx.restore();
    },
    [exercise.animationKind, muscleZone, prop, tempo]
  );

  // Main 60fps animation loop without 60Hz React state churn
  useEffect(() => {
    if (sourceMode !== "live") return;
    let rafId = 0;
    let lastTs = performance.now();
    const totalCycleSec =
      Math.max(0.5, tempo.eccentricSec) +
      Math.max(0.2, tempo.pauseSec) +
      Math.max(0.5, tempo.concentricSec) +
      Math.max(0.2, tempo.topPauseSec ?? 0.4);

    // Paint initial frame immediately
    drawFrame(progressRef.current);

    const tick = (now: number) => {
      const dtSec = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (isPlayingRef.current) {
        const delta = (dtSec * speedRef.current) / totalCycleSec;
        progressRef.current = (progressRef.current + delta) % 1;
        drawFrame(progressRef.current);

        if (scrubberRef.current) {
          scrubberRef.current.value = String(Math.round(progressRef.current * 1000));
        }

        const quant = Math.floor(progressRef.current * 25); // ~25 HUD updates per cycle
        if (quant !== lastHudQuantRef.current) {
          lastHudQuantRef.current = quant;
          setHudState(computeCycleState(progressRef.current, exercise.animationKind, tempo));
          setProgressPct(Math.round(progressRef.current * 100));
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [drawFrame, exercise.animationKind, sourceMode, tempo]);

  const handleScrub = (nextVal: number) => {
    const clamped = Math.max(0, Math.min(1, nextVal / 1000));
    progressRef.current = clamped;
    if (isPlaying) {
      setIsPlaying(false);
    }
    drawFrame(clamped);
    setHudState(computeCycleState(clamped, exercise.animationKind, tempo));
    setProgressPct(Math.round(clamped * 100));
  };

  const handleCycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(speed);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setSpeed(next);
  };

  const handleRestart = () => {
    progressRef.current = 0;
    if (scrubberRef.current) scrubberRef.current.value = "0";
    drawFrame(0);
    setHudState(computeCycleState(0, exercise.animationKind, tempo));
    setProgressPct(0);
    setIsPlaying(true);
  };

  return (
    <div
      className="w-full overflow-hidden rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)]"
      data-testid={`live-player-${exercise.id}`}
      data-playing={isPlaying ? "true" : "false"}
    >
      {/* Top Status & Video / Schema Switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--form-border)] px-3.5 py-2 text-xs">
        <span className="min-w-0 truncate font-medium text-[var(--form-ink-primary)]">
          {sourceMode === "video" ? "Übungsvideo" : hudState.phaseLabelDe}
        </span>

        <div className="flex shrink-0 items-center gap-2.5 text-[11px] text-[var(--form-ink-secondary)] tabular-nums">
          {sourceMode === "live" && (
            <>
              <span>Spannung {hudState.tensionPct} %</span>
              {!compact && <span className="hidden sm:inline">· {hudState.breathingCueDe}</span>}
            </>
          )}
          {hasExternalVideo && !videoFailed && (
            <SegmentedControl
              aria-label="Ansichtsmodus"
              size="sm"
              value={sourceMode}
              onValueChange={(v) => setSourceMode(v as "video" | "live")}
              items={[
                { value: "video", label: "Video" },
                { value: "live", label: "Schema" },
              ]}
            />
          )}
        </div>
      </div>

      {/* Viewport */}
      {sourceMode === "video" && !videoFailed && media?.videoUrl ? (
        <div className="relative bg-black">
          {!videoReady && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-white/70">
              Video wird geladen…
            </div>
          )}
          <video
            key={media.videoUrl}
            src={media.videoUrl}
            data-testid={`live-player-video-${exercise.id}`}
            autoPlay={!prefersReduced && autoPlay}
            muted
            loop
            playsInline
            controls
            onLoadedData={() => setVideoReady(true)}
            onError={() => {
              setVideoFailed(true);
              setSourceMode("live");
            }}
            className={`block w-full bg-black object-contain ${
              compact ? "aspect-[16/9] max-h-52" : "aspect-[16/9] max-h-72"
            }`}
          />
          {media.videoAttribution && (
            <div className="border-t border-[var(--form-border)] bg-[var(--form-surface-1)] px-3 py-1.5 text-[11px] text-[var(--form-ink-tertiary)]">
              Videoquelle: {media.videoAttribution}
            </div>
          )}
        </div>
      ) : sourceMode === "video" && !videoFailed && media?.embedUrl ? (
        <div className="relative bg-black">
          <iframe
            key={media.embedUrl}
            src={media.embedUrl}
            data-testid={`live-player-iframe-${exercise.id}`}
            title={`Video-Demonstration: ${exercise.name}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            onLoad={() => setVideoReady(true)}
            onError={() => {
              setVideoFailed(true);
              setSourceMode("live");
            }}
            className={`block w-full border-0 bg-black ${
              compact ? "aspect-[16/9] max-h-52" : "aspect-[16/9] max-h-72"
            }`}
          />
          {media.videoAttribution && (
            <div className="border-t border-[var(--form-border)] bg-[var(--form-surface-1)] px-3 py-1.5 text-[11px] text-[var(--form-ink-tertiary)]">
              Videoquelle: {media.videoAttribution}
            </div>
          )}
        </div>
      ) : (
        <div className="relative flex w-full items-center justify-center bg-[var(--form-surface-1)]/50">
          <canvas
            ref={canvasRef}
            data-testid={`live-player-canvas-${exercise.id}`}
            aria-label={`Live-Bewegungsvorschau für ${exercise.name}: ${hudState.phaseLabelDe}`}
            className={`block w-full max-w-[540px] ${
              compact ? "aspect-[16/9] max-h-48" : "aspect-[16/9] max-h-64"
            }`}
          />
          {!compact && (
            <div className="pointer-events-none absolute bottom-2 left-3.5 text-[11px] text-[var(--form-ink-tertiary)] sm:hidden">
              {hudState.breathingCueDe}
            </div>
          )}
        </div>
      )}

      {/* Interactive Player Controls Dock */}
      {sourceMode === "live" && (
        <div className="flex items-center gap-2 border-t border-[var(--form-border)] bg-[var(--form-surface-1)] px-2.5 py-2">
          <button
            type="button"
            onClick={() => setIsPlaying((v) => !v)}
            aria-label={isPlaying ? "Wiedergabe pausieren" : "Wiedergabe starten"}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[var(--form-accent)]/12 text-[var(--form-accent)] transition-colors hover:bg-[var(--form-accent)]/20"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div className="flex min-w-0 flex-1 items-center gap-2">
            <input
              ref={scrubberRef}
              type="range"
              min={0}
              max={1000}
              defaultValue={250}
              aria-label="Bewegungsablauf spulen"
              onChange={(e) => handleScrub(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[var(--form-accent)]"
            />
            <span className="hidden w-9 shrink-0 text-right text-[11px] text-[var(--form-ink-tertiary)] tabular-nums sm:inline">
              {progressPct}%
            </span>
          </div>

          <button
            type="button"
            onClick={handleCycleSpeed}
            aria-label={`Tempo ändern, aktuell ${speed}x`}
            className="flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center gap-1 rounded-xl border border-[var(--form-border)] px-2.5 text-xs font-medium text-[var(--form-ink-primary)] tabular-nums hover:bg-[var(--form-surface-2)]"
          >
            <Gauge className="h-3.5 w-3.5 text-[var(--form-ink-tertiary)]" aria-hidden="true" />
            {speed}×
          </button>

          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            aria-label={showGuides ? "Gelenklinien ausblenden" : "Gelenklinien einblenden"}
            aria-pressed={showGuides}
            className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border transition-colors ${
              showGuides
                ? "border-[var(--form-accent)] bg-[var(--form-accent)]/12 text-[var(--form-accent)]"
                : "border-[var(--form-border)] text-[var(--form-ink-tertiary)] hover:text-[var(--form-ink-primary)]"
            }`}
          >
            <Crosshair className="h-4 w-4" aria-hidden="true" />
          </button>

          {!compact && (
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Wiederholung neu starten"
              className="hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[var(--form-border)] text-[var(--form-ink-secondary)] hover:text-[var(--form-ink-primary)] sm:flex"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
