import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowUp, Loader2 } from "lucide-react";

export type AquariumPromptProps = {
  title?: string;
  placeholder?: string;
  /** Called with the trimmed prompt text when submitted */
  onSubmit?: (text: string) => void;
  /** Number of fish swimming inside the interactive backdrop */
  fish?: number;
  /** Optional subtle preview animation toggle */
  autoplay?: boolean;
  /** Allow users to pause/disable the canvas animation for battery saving */
  animationEnabled?: boolean;
  /** Disables submission while the AI coach is responding */
  loading?: boolean;
  disabled?: boolean;
  /** Optional extra control placed inside the prompt bar (e.g. Lenso microphone trigger) */
  leadingControl?: ReactNode;
  className?: string;
};

interface Swimmer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  group: number;
  scale: number;
  tailPhase: number;
  alert: number;
  fade: number;
}

interface RisingBubble {
  x: number;
  y: number;
  radius: number;
  riseSpeed: number;
  driftPhase: number;
}

interface WaterRing {
  x: number;
  y: number;
  bornAt: number;
}

type RGB = [number, number, number];

const PIXEL_BLOCK = 4;
const FISH_PALETTES: Array<{ body: RGB; belly: RGB; fin: RGB; band?: RGB; length: number; heightRatio: number; groupSize: number; cruise: number }> = [
  { body: [242, 130, 56], belly: [255, 190, 128], fin: [194, 86, 30], band: [245, 248, 250], length: 12, heightRatio: 0.48, groupSize: 3, cruise: 0.95 },
  { body: [64, 138, 224], belly: [128, 186, 245], fin: [240, 204, 72], length: 13, heightRatio: 0.54, groupSize: 4, cruise: 1.05 },
  { body: [232, 196, 62], belly: [250, 228, 122], fin: [194, 152, 24], length: 9, heightRatio: 0.58, groupSize: 4, cruise: 1.1 },
  { body: [176, 212, 232], belly: [226, 242, 250], fin: [128, 170, 196], length: 7, heightRatio: 0.36, groupSize: 8, cruise: 1.3 },
];

const DITHER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => n / 16 - 0.5);

function createSwimmers(count: number, width: number, height: number): Swimmer[] {
  const list: Swimmer[] = [];
  let g = 0;
  const safeW = Math.max(240, width);
  const safeH = Math.max(180, height);
  while (list.length < count) {
    const palette = FISH_PALETTES[g % FISH_PALETTES.length];
    const centerX = 48 + Math.random() * (safeW - 96);
    const centerY = 36 + Math.random() * (safeH - 80);
    const dir = Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < palette.groupSize && list.length < count; i++) {
      list.push({
        x: centerX + (Math.random() - 0.5) * 56,
        y: centerY + (Math.random() - 0.5) * 34,
        vx: dir * (0.55 + Math.random() * 0.45),
        vy: (Math.random() - 0.5) * 0.25,
        group: g % FISH_PALETTES.length,
        scale: 0.85 + Math.random() * 0.3,
        tailPhase: Math.random() * Math.PI * 2,
        alert: 0,
        fade: 0,
      });
    }
    g++;
  }
  return list;
}

function drawSwimmer(data: Uint8ClampedArray, w: number, h: number, fish: Swimmer) {
  const palette = FISH_PALETTES[fish.group];
  const len = palette.length * fish.scale;
  const thick = len * palette.heightRatio;
  const cx = fish.x / PIXEL_BLOCK;
  const cy = fish.y / PIXEL_BLOCK;
  const facing = fish.vx >= 0 ? 1 : -1;
  const slope = Math.max(-0.55, Math.min(0.55, Math.atan2(fish.vy, Math.abs(fish.vx) + 0.001))) * facing;
  const cosA = Math.cos(-slope);
  const sinA = Math.sin(-slope);
  const tailOffset = Math.sin(fish.tailPhase) * 0.32;
  const span = Math.ceil(len * 0.78);
  const opacity = 1 - fish.fade;
  if (opacity <= 0.03) return;

  for (let py = Math.floor(cy - span); py <= cy + span; py++) {
    if (py < 0 || py >= h) continue;
    for (let px = Math.floor(cx - span); px <= cx + span; px++) {
      if (px < 0 || px >= w) continue;
      const dx = (px + 0.5 - cx) * facing;
      const dy = py + 0.5 - cy;
      const u = dx * cosA - dy * sinA * facing;
      const v = dx * sinA * facing + dy * cosA;
      let color: RGB | null = null;
      const nu = u / (len * 0.5);
      const nv = v / (thick * 0.5);
      if (nu * nu + nv * nv <= 1) {
        color = v > thick * 0.1 ? palette.belly : v < -thick * 0.2 ? palette.fin : palette.body;
        if (palette.band && (Math.abs(u - len * 0.12) < 0.85 || Math.abs(u + len * 0.17) < 0.75)) {
          color = palette.band;
        }
        if (Math.abs(u - len * 0.28) < 0.7 && Math.abs(v + thick * 0.07) < 0.7) {
          color = [18, 24, 34];
        }
      } else {
        const tailX = -u - len * 0.42;
        const tailY = v - tailOffset * tailX;
        if (tailX > 0 && tailX < len * 0.32 && Math.abs(tailY) < tailX * 0.9 + 0.35) {
          color = palette.fin;
        } else if (u > -len * 0.14 && u < len * 0.14 && v < -thick * 0.44 && v > -thick * 0.44 - (len * 0.14 - Math.abs(u)) * 0.85) {
          color = palette.fin;
        }
      }
      if (!color) continue;
      const i = (py * w + px) * 4;
      data[i] = data[i] + (color[0] - data[i]) * opacity;
      data[i + 1] = data[i + 1] + (color[1] - data[i + 1]) * opacity;
      data[i + 2] = data[i + 2] + (color[2] - data[i + 2]) * opacity;
    }
  }
}

/**
 * Interactive prompt bar floating inside a crisp pixel-art aquarium tank.
 * Harmonized with FORM's Lenso dark/light palette, supports reduced-motion,
 * battery-saving pause toggle, and microphone slot injection.
 */
export function AquariumPrompt({
  title = "Frag deinen KI-Coach",
  placeholder = "z. B. „3 Sätze à 12 Wdh. mit 20 kg“",
  onSubmit,
  fish: fishCount = 22,
  autoplay = false,
  animationEnabled = true,
  loading = false,
  disabled = false,
  leadingControl,
  className = "",
}: AquariumPromptProps) {
  const prefersReduced = !!useReducedMotion();
  const activeAnimation = animationEnabled && !prefersReduced;
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState("");
  const [bubbleMsg, setBubbleMsg] = useState<{ id: number; text: string } | null>(null);
  const inView = useInView(rootRef, { amount: 0.1 });
  const inViewRef = useRef(inView);
  inViewRef.current = inView;
  const headingId = useId();

  const simRef = useRef({
    swimmers: [] as Swimmer[],
    bubbles: [] as RisingBubble[],
    rings: [] as WaterRing[],
    pointer: { x: -999, y: -999, inside: false },
    focusPoint: { x: 0, y: 0, at: -9999 },
    gatherAt: { x: 0, y: 0, at: -9999 },
    width: 0,
    height: 0,
  });

  const markTyping = useCallback(() => {
    const inp = inputRef.current;
    const root = rootRef.current;
    if (!inp || !root) return;
    const ir = inp.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    const approxX = ir.left - rr.left + Math.min(ir.width - 28, Math.max(24, inp.value.length * 8.5));
    const approxY = ir.top - rr.top + ir.height / 2;
    simRef.current.focusPoint = { x: approxX, y: approxY, at: performance.now() };
    if (activeAnimation) {
      simRef.current.bubbles.push({
        x: approxX + (Math.random() - 0.5) * 10,
        y: approxY - 12,
        radius: 1 + Math.round(Math.random()),
        riseSpeed: 0.45 + Math.random() * 0.4,
        driftPhase: Math.random() * 6,
      });
    }
  }, [activeAnimation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const ctx = canvas.getContext("2d");
    const offscreen = document.createElement("canvas");
    const octx = offscreen.getContext("2d", { willReadFrequently: true });
    if (!ctx || !octx) return;

    let frameBuffer: ImageData | null = null;
    const sim = simRef.current;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sim.width = Math.max(1, root.clientWidth);
      sim.height = Math.max(1, root.clientHeight);
      canvas.width = Math.round(sim.width * dpr);
      canvas.height = Math.round(sim.height * dpr);
      offscreen.width = Math.max(1, Math.ceil(sim.width / PIXEL_BLOCK));
      offscreen.height = Math.max(1, Math.ceil(sim.height / PIXEL_BLOCK));
      frameBuffer = octx.createImageData(offscreen.width, offscreen.height);
      if (!sim.swimmers.length) sim.swimmers = createSwimmers(fishCount, sim.width, sim.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(root);

    let raf = 0;
    let lastTs = performance.now();
    const startTs = lastTs;

    const updateSim = (dt: number, now: number) => {
      const k = dt * 60;
      const watching = now - sim.focusPoint.at < 1500;
      const gathering = now - sim.gatherAt.at < 1200;
      const { swimmers, width, height, pointer } = sim;

      for (let i = 0; i < swimmers.length; i++) {
        const s = swimmers[i];
        const palette = FISH_PALETTES[s.group];
        let ax = 0;
        let ay = 0;
        let sumX = 0;
        let sumY = 0;
        let sumVx = 0;
        let sumVy = 0;
        let neighbors = 0;

        for (let j = 0; j < swimmers.length; j++) {
          if (i === j) continue;
          const other = swimmers[j];
          const dx = other.x - s.x;
          const dy = other.y - s.y;
          const d2 = dx * dx + dy * dy;
          const sepDist = (palette.length + FISH_PALETTES[other.group].length) * PIXEL_BLOCK * 0.55;
          if (d2 < sepDist * sepDist && d2 > 0.01) {
            const dist = Math.sqrt(d2);
            ax -= (dx / dist) * (sepDist - dist) * 0.011;
            ay -= (dy / dist) * (sepDist - dist) * 0.011;
          }
          if (other.group === s.group && d2 < 72 * 72) {
            sumX += other.x;
            sumY += other.y;
            sumVx += other.vx;
            sumVy += other.vy;
            neighbors++;
          }
        }
        if (neighbors > 0) {
          ax += (sumX / neighbors - s.x) * 0.00045 + (sumVx / neighbors - s.vx) * 0.02;
          ay += (sumY / neighbors - s.y) * 0.00045 + (sumVy / neighbors - s.vy) * 0.02;
        }

        const tSec = now / 1000;
        const anchorX = width * (0.5 + 0.36 * Math.sin(tSec * 0.08 + s.group * 1.7));
        const anchorY = height * (0.46 + 0.25 * Math.cos(tSec * 0.1 + s.group * 2.4));
        ax += (anchorX - s.x) * 0.00032;
        ay += (anchorY - s.y) * 0.00032;

        s.tailPhase += (0.16 + Math.hypot(s.vx, s.vy) * 0.11) * k;
        ax += Math.sin(now * 0.0006 + i * 1.9) * 0.01;
        ay += Math.cos(now * 0.0008 + i * 2.1) * 0.007;

        const pad = 32;
        if (s.x < pad) ax += (pad - s.x) * 0.006;
        if (s.x > width - pad) ax -= (s.x - (width - pad)) * 0.006;
        if (s.y < pad) ay += (pad - s.y) * 0.006;
        if (s.y > height - pad - 24) ay -= (s.y - (height - pad - 24)) * 0.007;

        if (pointer.inside && !gathering) {
          const dx = s.x - pointer.x;
          const dy = s.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 100 && dist > 0.1) {
            const strength = (100 - dist) / 100;
            ax += (dx / dist) * strength * 0.55;
            ay += (dy / dist) * strength * 0.55;
            s.alert = Math.max(s.alert, strength);
          }
        }

        for (const ring of sim.rings) {
          const age = (now - ring.bornAt) / 1000;
          if (age > 0.6) continue;
          const dx = s.x - ring.x;
          const dy = s.y - ring.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 140) {
            ax += (dx / dist) * 0.45 * (1 - dist / 140);
            ay += (dy / dist) * 0.45 * (1 - dist / 140);
            s.alert = 1;
          }
        }

        if (watching && !gathering) {
          const dx = sim.focusPoint.x - s.x;
          const dy = sim.focusPoint.y - s.y;
          const dist = Math.hypot(dx, dy) || 1;
          const pull = (dist - (44 + (i % 4) * 10)) * 0.0014;
          ax += (dx / dist) * pull;
          ay += (dy / dist) * pull;
        }

        if (gathering) {
          const dx = sim.gatherAt.x - s.x;
          const dy = sim.gatherAt.y - s.y;
          const dist = Math.hypot(dx, dy) || 1;
          ax += (dx / dist) * 0.28;
          ay += (dy / dist) * 0.28;
          if (dist < 28) s.fade = Math.min(1, s.fade + 0.1 * k);
        } else if (s.fade > 0) {
          s.fade = Math.max(0, s.fade - 0.025 * k);
          if (s.fade > 0.85) {
            s.x = Math.random() < 0.5 ? -16 : width + 16;
            s.y = 32 + Math.random() * Math.max(40, height - 80);
            s.vx = s.x < 0 ? 0.9 : -0.9;
          }
        }

        s.alert = Math.max(0, s.alert - 0.02 * k);
        const speedCap = 1.15 * palette.cruise * (1 + s.alert * 1.9 + (gathering ? 1.4 : 0));
        s.vx += ax * k;
        s.vy += ay * k;
        const speed = Math.hypot(s.vx, s.vy);
        const floor = 0.3 * palette.cruise;
        if (speed > speedCap) {
          s.vx *= speedCap / speed;
          s.vy *= speedCap / speed;
        } else if (speed < floor) {
          s.vx *= floor / Math.max(speed, 0.01);
          s.vy *= floor / Math.max(speed, 0.01);
        }
        s.vy *= 0.985;
        s.x += s.vx * k;
        s.y += s.vy * k;
      }

      if (Math.random() < 0.03 * k) {
        sim.bubbles.push({
          x: width * (0.08 + Math.random() * 0.84),
          y: height - 18,
          radius: 1 + Math.round(Math.random()),
          riseSpeed: 0.3 + Math.random() * 0.35,
          driftPhase: Math.random() * 6,
        });
      }
      sim.bubbles = sim.bubbles.filter((b) => {
        b.y -= b.riseSpeed * k;
        b.driftPhase += 0.07 * k;
        return b.y > -8;
      });
      sim.rings = sim.rings.filter((r) => now - r.bornAt < 1100);
    };

    const renderTank = (now: number) => {
      if (!frameBuffer) return;
      const lw = offscreen.width;
      const lh = offscreen.height;
      const data = frameBuffer.data;
      const t = (now - startTs) / 1000;
      const isDark = document.documentElement.classList.contains("dark");

      for (let y = 0; y < lh; y++) {
        const gy = y / Math.max(1, lh);
        for (let x = 0; x < lw; x++) {
          const i = (y * lw + x) * 4;
          const wave =
            Math.sin(x * 0.2 + t * 0.75 + Math.sin(y * 0.16 + t * 0.5) * 1.4) +
            Math.sin(y * 0.18 - t * 0.6 + Math.sin(x * 0.12 - t * 0.4) * 1.3);
          const shimmer = wave > 1.3 ? (1 - gy * 0.7) * (activeAnimation ? 1 : 0.4) : 0;
          const beam = Math.max(0, Math.sin((x - y * 0.5) * 0.09 + t * 0.12)) ** 5 * (1 - gy) * 0.35;
          const dither = DITHER_4X4[(y & 3) * 4 + (x & 3)] * 0.08;
          const band = Math.round(Math.max(0, Math.min(1, gy + dither)) * 6) / 6;

          let r: number;
          let g: number;
          let b: number;
          if (isDark) {
            r = 22 - 14 * band;
            g = 62 - 34 * band;
            b = 88 - 38 * band;
          } else {
            r = 178 - 108 * band;
            g = 226 - 58 * band;
            b = 238 - 44 * band;
          }
          const light = shimmer * (isDark ? 0.18 : 0.22) + beam * (isDark ? 0.24 : 0.3);
          data[i] = r + (240 - r) * light;
          data[i + 1] = g + (250 - g) * light;
          data[i + 2] = b + (255 - b) * light;
          data[i + 3] = 255;
        }
      }

      // Subtle seabed & kelp swaying gently at the bottom
      const bedTop = lh - 5;
      for (let y = bedTop; y < lh; y++) {
        for (let x = 0; x < lw; x++) {
          const bump = Math.sin(x * 0.28) * 0.7 + Math.sin(x * 0.13) * 1.1;
          if (y < bedTop + 1.5 + bump) continue;
          const i = (y * lw + x) * 4;
          const grain = (x * 11 + y * 17) % 6 === 0 ? 10 : 0;
          if (isDark) {
            data[i] = 26 - grain * 0.4;
            data[i + 1] = 36 - grain * 0.4;
            data[i + 2] = 44 - grain * 0.4;
          } else {
            data[i] = 222 - grain;
            data[i + 1] = 212 - grain;
            data[i + 2] = 186 - grain;
          }
        }
      }

      for (let sx = 4; sx < lw; sx += 12) {
        const tall = 6 + ((sx * 7) % 7);
        for (let k = 0; k < tall; k++) {
          const x = Math.round(sx + Math.sin(t * 1.1 + sx + k * 0.32) * (k * 0.1));
          const y = bedTop - k + 1;
          if (x < 0 || x >= lw || y < 0) continue;
          const i = (y * lw + x) * 4;
          if (isDark) {
            data[i] = k % 2 === 0 ? 22 : 34;
            data[i + 1] = k % 2 === 0 ? 84 : 108;
            data[i + 2] = k % 2 === 0 ? 74 : 92;
          } else {
            data[i] = k % 2 === 0 ? 38 : 58;
            data[i + 1] = k % 2 === 0 ? 128 : 154;
            data[i + 2] = k % 2 === 0 ? 102 : 122;
          }
        }
      }

      for (const bubble of sim.bubbles) {
        const bx = Math.round((bubble.x + Math.sin(bubble.driftPhase) * 3) / PIXEL_BLOCK);
        const by = Math.round(bubble.y / PIXEL_BLOCK);
        for (let yy = -bubble.radius; yy <= bubble.radius; yy++) {
          for (let xx = -bubble.radius; xx <= bubble.radius; xx++) {
            const x = bx + xx;
            const y = by + yy;
            if (x < 0 || y < 0 || x >= lw || y >= lh) continue;
            const r2 = xx * xx + yy * yy;
            if (r2 > bubble.radius * bubble.radius + 0.5) continue;
            const i = (y * lw + x) * 4;
            const mix = r2 >= bubble.radius * bubble.radius - 0.5 ? 0.65 : 0.2;
            data[i] += (255 - data[i]) * mix;
            data[i + 1] += (255 - data[i + 1]) * mix;
            data[i + 2] += (255 - data[i + 2]) * mix;
          }
        }
      }

      for (const ring of sim.rings) {
        const age = (now - ring.bornAt) / 1000;
        const radius = (age * 120) / PIXEL_BLOCK;
        const alpha = 0.5 * (1 - age / 1.1);
        const cx = ring.x / PIXEL_BLOCK;
        const cy = ring.y / PIXEL_BLOCK;
        const steps = Math.max(12, Math.round(radius * 5));
        for (let p = 0; p < steps; p++) {
          const ang = (p / steps) * Math.PI * 2;
          const x = Math.round(cx + Math.cos(ang) * radius);
          const y = Math.round(cy + Math.sin(ang) * radius * 0.78);
          if (x < 0 || y < 0 || x >= lw || y >= lh) continue;
          const i = (y * lw + x) * 4;
          data[i] += (255 - data[i]) * alpha;
          data[i + 1] += (255 - data[i + 1]) * alpha;
          data[i + 2] += (255 - data[i + 2]) * alpha;
        }
      }

      for (const fish of sim.swimmers) drawSwimmer(data, lw, lh, fish);
      octx.putImageData(frameBuffer, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
    };

    // Draw initial frame immediately
    renderTank(lastTs);

    if (!activeAnimation) {
      return () => ro.disconnect();
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (inViewRef.current && !document.hidden) {
        updateSim(dt, now);
        renderTank(now);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [fishCount, activeAnimation]);

  const toLocal = (e: { clientX: number; clientY: number }) => {
    const rect = rootRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = toLocal(e);
    simRef.current.pointer = { x: p.x, y: p.y, inside: true };
  };

  const handlePointerLeave = () => {
    simRef.current.pointer.inside = false;
  };

  const handleWaterTap = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (formRef.current?.contains(e.target as Node)) return;
    const p = toLocal(e);
    simRef.current.rings.push({ x: p.x, y: p.y, bornAt: performance.now() });
  };

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || loading || disabled) return;
    if (rootRef.current && formRef.current) {
      const rr = rootRef.current.getBoundingClientRect();
      const fr = formRef.current.getBoundingClientRect();
      simRef.current.gatherAt = {
        x: (fr.left + fr.right) / 2 - rr.left,
        y: (fr.top + fr.bottom) / 2 - rr.top,
        at: performance.now(),
      };
    }
    setBubbleMsg({ id: Date.now(), text: cleaned });
    setText("");
    onSubmit?.(cleaned);
  };

  useEffect(() => {
    if (!bubbleMsg) return;
    const timer = setTimeout(() => setBubbleMsg(null), 1900);
    return () => clearTimeout(timer);
  }, [bubbleMsg]);

  useEffect(() => {
    if (text) {
      const id = requestAnimationFrame(markTyping);
      return () => cancelAnimationFrame(id);
    }
  }, [text, markTyping]);

  // Suppress unused autoplay warning while preserving prop API
  void autoplay;

  return (
    <div
      ref={rootRef}
      data-testid="aquarium-prompt"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handleWaterTap}
      className={`relative min-h-[240px] w-full min-w-0 max-w-full select-none overflow-hidden rounded-[24px] border border-[var(--form-border)] bg-[#0f3447] dark:bg-[#0d2433] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.45)] ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full max-w-full [image-rendering:pixelated]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(4,18,28,0.82)_0%,rgba(4,18,28,0.44)_58%,rgba(4,18,28,0.16)_100%)]"
      />
      <div className="pointer-events-none relative z-10 flex min-h-[240px] w-full min-w-0 flex-col items-center justify-center px-4 py-7 sm:px-6">
        <h3
          id={headingId}
          className="m-0 text-center text-[clamp(1.25rem,3vw,1.75rem)] font-medium tracking-[-0.025em] text-[#eef6fb] [text-shadow:0_2px_18px_rgba(0,0,0,0.75)]"
        >
          {title}
        </h3>
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="pointer-events-auto relative mt-5 flex w-full max-w-[620px] items-center gap-2 rounded-[20px] border border-white/25 bg-[#0a131c]/75 p-1.5 pl-2.5 shadow-[0_14px_32px_-16px_rgba(0,30,45,0.65)] backdrop-blur-xl"
        >
          {leadingControl && <div className="shrink-0">{leadingControl}</div>}
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onClick={markTyping}
            disabled={disabled || loading}
            placeholder={placeholder}
            aria-labelledby={headingId}
            className="h-11 min-w-0 flex-1 bg-transparent px-2 text-[15px] text-[#f5f7fa] outline-none placeholder:text-[#c7d8e6]/70 disabled:opacity-60"
          />
          <motion.button
            ref={sendRef}
            type="submit"
            disabled={!text.trim() || loading || disabled}
            aria-label="Nachricht senden"
            whileTap={{ scale: 0.92 }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#5b9dff] text-white outline-none transition-opacity disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            )}
          </motion.button>

          <AnimatePresence>
            {bubbleMsg && (
              <motion.div
                key={bubbleMsg.id}
                aria-live="polite"
                initial={{ y: 0, opacity: 0, scale: 0.7 }}
                animate={{ y: -96, opacity: [0, 1, 1, 0], scale: [0.7, 1, 1, 1.08] }}
                transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1], opacity: { times: [0, 0.14, 0.75, 1], duration: 1.8 } }}
                style={{ x: "-50%" }}
                className="pointer-events-none absolute left-1/2 top-0 max-w-[82%] truncate rounded-full border border-white/25 bg-black/55 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-md"
              >
                {bubbleMsg.text}
              </motion.div>
            )}
          </AnimatePresence>
        </form>
        <p className="m-0 mt-3 text-center text-xs text-[#e0eef7]/90 [text-shadow:0_1px_10px_rgba(0,0,0,0.85)]">
          {activeAnimation
            ? "Bewege den Zeiger oder tippe ins Wasser. Enter sendet an deinen Coach."
            : "Animation pausiert (Energiesparen / reduzierte Bewegung)."}
        </p>
      </div>
    </div>
  );
}
