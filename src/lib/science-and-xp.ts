import type {
  Difficulty,
  FitnessGoalKey,
  LeaderboardEntry,
  LeagueId,
  PersonalRecordEvent,
  UnitSystem,
  WorkoutLog,
} from "../types/fitness";
import { estimate1RM, formatWeight } from "./fitness-math";

export interface LeagueDef {
  id: LeagueId;
  label: string;
  minXp: number;
  accent: string;
}

export const LEAGUES: LeagueDef[] = [
  { id: "bronze", label: "Bronze", minXp: 0, accent: "#b08d57" },
  { id: "silver", label: "Silber", minXp: 400, accent: "#94a3b8" },
  { id: "gold", label: "Gold", minXp: 1100, accent: "#d4a017" },
  { id: "platinum", label: "Platin", minXp: 2400, accent: "#38bdf8" },
  { id: "diamond", label: "Diamant", minXp: 4500, accent: "#818cf8" },
];

export const XP_RULES_SUMMARY: Array<{ title: string; points: string; note: string }> = [
  { title: "Trainingseinheit abschließen", points: "+30 XP", note: "Basiswert pro sauber beendeter Einheit." },
  { title: "Abgeschlossene Sätze", points: "+4 XP / Satz", note: "Gedeckelt bei +60 XP pro Einheit gegen Spam." },
  { title: "Trainingsdauer", points: "+1 XP / 3 Min.", note: "Gedeckelt bei +20 XP pro Einheit." },
  { title: "Neue persönliche Bestleistung (PR)", points: "+35 XP / PR", note: "Max. 2 gewertete PRs pro Einheit (+70 XP)." },
  { title: "Konstanz-Serie (inkl. Ruhetage)", points: "+10 / +20 XP", note: "Ab 3 Tagen Serie +10 XP, ab 7 Tagen +20 XP." },
  { title: "Wochenziel erreicht", points: "+25 XP", note: "Sobald dein geplantes Wochenpensum geschafft ist." },
];

export function getIsoWeekKey(date: Date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getLeagueForXp(totalXp: number): {
  league: LeagueDef;
  nextLeague: LeagueDef | null;
  progressPct: number;
  xpToNext: number;
} {
  const safeXp = Math.max(0, Math.round(totalXp));
  let idx = 0;
  for (let i = LEAGUES.length - 1; i >= 0; i--) {
    if (safeXp >= LEAGUES[i].minXp) {
      idx = i;
      break;
    }
  }
  const league = LEAGUES[idx];
  const nextLeague = idx < LEAGUES.length - 1 ? LEAGUES[idx + 1] : null;
  if (!nextLeague) {
    return { league, nextLeague: null, progressPct: 100, xpToNext: 0 };
  }
  const span = Math.max(1, nextLeague.minXp - league.minXp);
  const progressPct = Math.max(0, Math.min(100, Math.round(((safeXp - league.minXp) / span) * 100)));
  return {
    league,
    nextLeague,
    progressPct,
    xpToNext: Math.max(0, nextLeague.minXp - safeXp),
  };
}

export function calculateEnhancedWorkoutXp(params: {
  totalSets: number;
  durationSeconds: number;
  prCount?: number;
  streakDays?: number;
  hitWeeklyPlanGoal?: boolean;
}): { total: number; breakdown: Array<{ label: string; points: number }> } {
  const breakdown: Array<{ label: string; points: number }> = [];
  const sets = Math.max(0, Math.round(params.totalSets));
  const mins = Math.max(0, Math.floor(params.durationSeconds / 60));

  if (sets > 0 || mins >= 5) {
    breakdown.push({ label: "Einheit abgeschlossen", points: 30 });
  }
  const setPts = Math.min(60, sets * 4);
  if (setPts > 0) {
    breakdown.push({ label: `${sets} Sätze erledigt`, points: setPts });
  }
  const durPts = Math.min(20, Math.floor(mins / 3));
  if (durPts > 0) {
    breakdown.push({ label: `${mins} Min. Trainingszeit`, points: durPts });
  }
  const countedPrs = Math.min(2, Math.max(0, Math.round(params.prCount || 0)));
  if (countedPrs > 0) {
    breakdown.push({
      label: countedPrs === 1 ? "Neue Bestleistung (PR)" : `${countedPrs} Neue Bestleistungen`,
      points: countedPrs * 35,
    });
  }
  const streak = Math.max(0, params.streakDays || 0);
  if (streak >= 7) {
    breakdown.push({ label: `Konstanz-Serie (${streak} Tage)`, points: 20 });
  } else if (streak >= 3) {
    breakdown.push({ label: `Konstanz-Serie (${streak} Tage)`, points: 10 });
  }
  if (params.hitWeeklyPlanGoal) {
    breakdown.push({ label: "Wochenziel erreicht", points: 25 });
  }

  // Hard anti-spam cap of 225 XP per workout session
  const rawTotal = breakdown.reduce((sum, b) => sum + b.points, 0);
  const total = Math.min(225, rawTotal);
  return { total, breakdown };
}

export interface BestRecordEntry {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  e1rm: number | null;
}

export function buildBestRecordMap(workouts: WorkoutLog[]): Map<string, BestRecordEntry> {
  const best = new Map<string, BestRecordEntry>();
  for (const w of workouts) {
    if (w.status !== "completed") continue;
    for (const ex of w.exercises) {
      if (ex.isBodyweight || ex.isTimed) continue;
      for (const s of ex.sets) {
        if (!s.done || s.weightKg <= 0 || s.reps <= 0) continue;
        const e1rm = estimate1RM(s.weightKg, s.reps);
        const prev = best.get(ex.exerciseId);
        const beatsWeight = !prev || s.weightKg > prev.weightKg;
        const beatsE1rm = Boolean(prev && e1rm && (!prev.e1rm || e1rm > prev.e1rm));
        if (beatsWeight || beatsE1rm) {
          best.set(ex.exerciseId, {
            exerciseId: ex.exerciseId,
            exerciseName: ex.name,
            weightKg: Math.max(prev?.weightKg ?? 0, s.weightKg),
            reps: s.reps,
            e1rm: e1rm ?? prev?.e1rm ?? null,
          });
        }
      }
    }
  }
  return best;
}

export function buildPrCheerText(
  exerciseName: string,
  weightKg: number,
  reps: number,
  unitSystem: UnitSystem = "kg"
): string {
  const weightText =
    unitSystem === "lb"
      ? `${Math.round(weightKg * 2.20462)} Pfund`
      : `${Number.isInteger(weightKg) ? weightKg : weightKg.toFixed(1).replace(".", ",")} Kilo`;
  const repSuffix = reps > 1 ? ` für ${reps} Wiederholungen` : "";
  return `Herzlichen Glückwunsch! ${weightText} bei ${exerciseName}${repSuffix} – das ist richtig heftig und eine neue persönliche Bestleistung!`;
}

export function detectPersonalRecord(
  exerciseId: string,
  exerciseName: string,
  weightKg: number,
  reps: number,
  bestMap: Map<string, BestRecordEntry>,
  unitSystem: UnitSystem = "kg"
): PersonalRecordEvent | null {
  if (weightKg <= 0 || reps <= 0) return null;
  const prev = bestMap.get(exerciseId);
  const newE1rm = estimate1RM(weightKg, reps);

  // Require beating an existing positive record (or a solid first benchmark lift >= 10kg)
  const isNewWeight = prev ? weightKg > prev.weightKg : weightKg >= 10;
  const isNewE1rm = Boolean(prev && newE1rm && prev.e1rm && newE1rm > prev.e1rm);

  if (!isNewWeight && !isNewE1rm) return null;

  return {
    exerciseId,
    exerciseName,
    weightKg,
    reps,
    previousBestKg: prev?.weightKg ?? 0,
    previousE1rm: prev?.e1rm ?? null,
    newE1rm,
    cheerText: buildPrCheerText(exerciseName, weightKg, reps, unitSystem),
  };
}

/**
 * Smart Double Progression helper: suggests next small bump when previous top set was clean.
 */
export function suggestNextProgression(
  exerciseId: string,
  workouts: WorkoutLog[],
  unitSystem: UnitSystem = "kg"
): string | null {
  for (const w of workouts) {
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const doneSets = ex.sets.filter((s) => s.done);
    if (doneSets.length === 0) continue;
    const top = doneSets[0];
    if (ex.isTimed) {
      return `Tipp: +5 Sek. länger halten (zuletzt ${top.durationSec ?? 30} s).`;
    }
    if (ex.isBodyweight) {
      return `Tipp: +1 sauber kontrollierte Wdh. (zuletzt ${top.reps}).`;
    }
    if (top.reps >= 12 && (top.rir ?? 2) >= 2) {
      const step = unitSystem === "lb" ? "5 lb" : "2,5 kg";
      return `Progression: +${step} testen (zuletzt ${formatWeight(top.weightKg, unitSystem)} × ${top.reps}).`;
    }
    return `Progression: +1 Wdh. anpeilen (zuletzt ${formatWeight(top.weightKg, unitSystem)} × ${top.reps}).`;
  }
  return null;
}

/**
 * Calm deload detection over the most recent 21 days.
 */
export function detectDeloadRecommendation(workouts: WorkoutLog[]): {
  needed: boolean;
  reason: string;
} {
  const cutoff = Date.now() - 21 * 86400000;
  const recent = workouts.filter((w) => {
    if (w.status !== "completed") return false;
    const t = Date.parse(w.dateKey);
    return Number.isFinite(t) && t >= cutoff;
  });
  const totalSets = recent.reduce((s, w) => s + w.totalSets, 0);
  const avgRpeList = recent.map((w) => w.rpe).filter((r): r is number => typeof r === "number");
  const avgRpe =
    avgRpeList.length > 0 ? avgRpeList.reduce((a, b) => a + b, 0) / avgRpeList.length : null;

  if (recent.length >= 12 && (totalSets >= 180 || (avgRpe !== null && avgRpe >= 8.5))) {
    return {
      needed: true,
      reason: `Du hast in den letzten 3 Wochen ${recent.length} Einheiten (${totalSets} Sätze) absolviert. Eine leichtere Deload-Woche (ca. 40 % weniger Volumen) unterstützt Regeneration und langfristigen Fortschritt.`,
    };
  }
  return { needed: false, reason: "" };
}

/**
 * Evidence-based protein calculation anchored in Morton et al. (2018), BJSM meta-analysis
 * (49 studies, n=1,863): muscle-mass gain plateau around ~1.62 g/kg/day (95% CI upper ~2.2 g/kg/day).
 */
export function calculateScientificProtein(params: {
  weightKg: number;
  goal?: FitnessGoalKey;
  customPerKg?: number;
}): {
  optimalPerKg: number;
  optimalGrams: number;
  upperGrams: number;
  selectedPerKg: number;
  selectedGrams: number;
  comparison27Grams: number;
  efficiencyPct: number;
  note: string;
} {
  const w = Math.max(30, Math.min(250, params.weightKg || 72));
  const optimalPerKg =
    params.goal === "fat_loss_maintain" ? 2.0 : params.goal === "health_endurance" ? 1.4 : 1.62;
  const upperPerKg = params.goal === "fat_loss_maintain" ? 2.2 : 2.0;

  const selectedPerKg =
    typeof params.customPerKg === "number" && params.customPerKg >= 0.8 && params.customPerKg <= 3.0
      ? Math.round(params.customPerKg * 100) / 100
      : optimalPerKg;

  const optimalGrams = Math.round((w * optimalPerKg) / 5) * 5;
  const upperGrams = Math.round((w * upperPerKg) / 5) * 5;
  const selectedGrams = Math.round((w * selectedPerKg) / 5) * 5;
  const comparison27Grams = Math.round((w * 2.7) / 5) * 5;

  // Efficiency curve: rises steeply to ~1.62 g/kg, then flattens (diminishing returns beyond plateau)
  let efficiencyPct: number;
  if (selectedPerKg <= 0.8) {
    efficiencyPct = 55;
  } else if (selectedPerKg <= optimalPerKg) {
    const ratio = (selectedPerKg - 0.8) / Math.max(0.1, optimalPerKg - 0.8);
    efficiencyPct = Math.round(55 + ratio * 43);
  } else {
    efficiencyPct = Math.min(100, Math.round(98 + Math.min(2, (selectedPerKg - optimalPerKg) * 3)));
  }

  const note =
    selectedPerKg > 2.2
      ? `Laut Meta-Analyse (Morton et al., 2018, BJSM) liegt das Plateau für Muskelaufbau bei ca. 1,6 g/kg (Obergrenze ~2,2 g/kg). ${selectedPerKg.toFixed(1).replace(".", ",")} g/kg (${selectedGrams} g) bringt für gesunde Trainierende keinen nachgewiesenen Zusatzvorteil beim Aufbau.`
      : `Studien-Basis (Morton et al., 2018, BJSM, 49 Studien): Ab ca. 1,6 g/kg/Tag flacht der Zusatznutzen für Muskelaufbau deutlich ab (95-%-Bereich bis ~2,2 g/kg).`;

  return {
    optimalPerKg,
    optimalGrams,
    upperGrams,
    selectedPerKg,
    selectedGrams,
    comparison27Grams,
    efficiencyPct,
    note,
  };
}

/**
 * Realistic natural muscle-gain band estimator (never promises exact guaranteed kg).
 * Creatine is strictly optional and separates intracellular water retention from long-term lean gain.
 */
export function calculateMuscleGainProjection(params: {
  experience: Difficulty;
  consistencyPct: number;
  proteinEfficiencyPct: number;
  takesCreatine: boolean;
  age?: number;
  weightKg?: number;
}): {
  monthlyLowKg: number;
  monthlyHighKg: number;
  yearlyLowKg: number;
  yearlyHighKg: number;
  creatineWaterLowKg: number;
  creatineWaterHighKg: number;
  adherenceMultiplier: number;
  summary: string;
} {
  // Conservative natural hypertrophy monthly rate ranges (kg/month)
  const baseRange: Record<Difficulty, [number, number]> = {
    Einsteiger: [0.45, 0.9],
    Mittel: [0.22, 0.45],
    Fortgeschritten: [0.08, 0.2],
  };
  const [rawLow, rawHigh] = baseRange[params.experience] || baseRange.Einsteiger;

  const cons = Math.max(0.25, Math.min(1, (params.consistencyPct || 75) / 100));
  const prot = Math.max(0.55, Math.min(1, (params.proteinEfficiencyPct || 90) / 100));
  const ageFactor =
    typeof params.age === "number" && params.age >= 50 ? 0.8 : typeof params.age === "number" && params.age >= 38 ? 0.9 : 1;

  // Optional creatine gives a modest long-term resistance-training lean mass multiplier (~5-12% on gains)
  const creatineGainFactor = params.takesCreatine ? 1.08 : 1.0;
  const adherenceMultiplier = Math.round(cons * prot * ageFactor * creatineGainFactor * 100) / 100;

  const monthlyLowKg = Math.round(rawLow * adherenceMultiplier * 100) / 100;
  const monthlyHighKg = Math.round(rawHigh * adherenceMultiplier * 100) / 100;
  const yearlyLowKg = Math.round(monthlyLowKg * 10 * 10) / 10; // ~10 productive months accounting for holidays/deloads
  const yearlyHighKg = Math.round(monthlyHighKg * 10.5 * 10) / 10;

  const isMinor = typeof params.age === "number" && params.age < 18;
  const creatineWaterLowKg = params.takesCreatine && !isMinor ? 0.5 : 0;
  const creatineWaterHighKg = params.takesCreatine && !isMinor ? 1.4 : 0;

  const summary = params.takesCreatine && !isMinor
    ? `Mit ${params.experience}-Niveau, ${Math.round(cons * 100)} % Konstanz und optionalem Kreatin liegt eine realistische Bandbreite bei ca. ${yearlyLowKg.toFixed(1).replace(".", ",")}–${yearlyHighKg.toFixed(1).replace(".", ",")} kg reinem Muskelaufbau/Jahr (zzgl. ca. 0,5–1,4 kg Wasser im Muskel zu Beginn, kein Muss).`
    : `Mit ${params.experience}-Niveau und ${Math.round(cons * 100)} % Konstanz liegt eine realistische, genetikabhängige Bandbreite bei ca. ${yearlyLowKg.toFixed(1).replace(".", ",")}–${yearlyHighKg.toFixed(1).replace(".", ",")} kg Muskelaufbau/Jahr.`;

  return {
    monthlyLowKg,
    monthlyHighKg,
    yearlyLowKg,
    yearlyHighKg,
    creatineWaterLowKg,
    creatineWaterHighKg,
    adherenceMultiplier,
    summary,
  };
}

/**
 * Transparent relative strength percentile against conservative natural training reference ratios (1RM / bodyweight).
 */
export function calculateStrengthPercent(params: {
  exerciseName: string;
  weightKg: number;
  reps: number;
  bodyWeightKg: number;
}): {
  e1rm: number;
  ratio: number;
  percent: number;
  tierLabel: string;
  nextMilestoneKg: number;
} {
  const bw = Math.max(35, params.bodyWeightKg || 75);
  const e1rm = estimate1RM(params.weightKg, params.reps) ?? Math.round(params.weightKg * (1 + params.reps / 30));
  const ratio = Math.round((e1rm / bw) * 100) / 100;

  const lower = params.exerciseName.toLowerCase();
  // Conservative 1RM / BW reference scale for "100% Strong Advanced Recreational"
  let fullRef = 0.9;
  if (/kniebeuge|squat|beinpresse/.test(lower)) fullRef = 1.6;
  else if (/kreuzheben|deadlift|rdl|rumän/.test(lower)) fullRef = 1.9;
  else if (/bankdrücken|bench|brustpresse/.test(lower)) fullRef = 1.25;
  else if (/rudern|row|klimmzug|latzug|pull/.test(lower)) fullRef = 1.1;
  else if (/schulterdrücken|overhead|press/.test(lower)) fullRef = 0.8;
  else if (/curl|preacher|bizeps|trizeps/.test(lower)) fullRef = 0.58;

  const percent = Math.max(5, Math.min(100, Math.round((ratio / fullRef) * 100)));
  const tierLabel =
    percent >= 90
      ? "Sehr stark"
      : percent >= 72
        ? "Fortgeschritten"
        : percent >= 50
          ? "Solides Mittel"
          : percent >= 30
            ? "Aufbauend"
            : "Basis";

  const nextTargetRatio = percent >= 90 ? fullRef * 1.1 : percent >= 72 ? fullRef * 0.9 : percent >= 50 ? fullRef * 0.72 : fullRef * 0.5;
  const nextMilestoneKg = Math.max(
    Math.ceil(params.weightKg + 2.5),
    Math.round((bw * nextTargetRatio) / 2.5) * 2.5
  );

  return { e1rm, ratio, percent, tierLabel, nextMilestoneKg };
}

/* ---------------- Deterministic Time-Scheduled Leaderboard Bots ---------------- */

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const FIRST_NAMES = [
  "Jonas", "Lukas", "Mia", "Hannah", "Felix", "Noah", "Lena", "Tim", "Paul", "Sofia",
  "Emilia", "Ben", "Leon", "Clara", "Max", "Laura", "Finn", "Marie", "Niklas", "Julian",
  "Moritz", "Sarah", "David", "Jan", "Klara", "Tom", "Nora", "Philipp", "Jule", "Anton",
  "Maja", "Luca", "Hanna", "Simon", "Lina", "Jakob", "Amelie", "Mats", "Frieda", "Erik",
];

const LAST_INITIALS = ["K.", "M.", "S.", "B.", "W.", "H.", "L.", "R.", "F.", "T.", "N.", "D.", "P."];

function formatJoinedLabel(joinedDate: Date, now: Date): string {
  const diffMs = now.getTime() - joinedDate.getTime();
  const hh = String(joinedDate.getHours()).padStart(2, "0");
  const mm = String(joinedDate.getMinutes()).padStart(2, "0");
  const timeStr = `${hh}:${mm}`;
  const isSameDay =
    joinedDate.getFullYear() === now.getFullYear() &&
    joinedDate.getMonth() === now.getMonth() &&
    joinedDate.getDate() === now.getDate();
  if (isSameDay) return `Heute, ${timeStr}`;
  const daysAgo = Math.floor(diffMs / 86400000);
  if (daysAgo <= 1) return `Gestern, ${timeStr}`;
  return `Vor ${daysAgo} Tagen`;
}

/**
 * Generates realistic, deterministic, time-scheduled sparring bots.
 * Each day adds 3 new profiles at varied times (including late afternoon like 17:48),
 * strictly filtered to those whose join time is <= now.
 */
export function generateScheduledLeaderboardBots(
  now: Date = new Date()
): Array<LeaderboardEntry & { isBot: true }> {
  const bots: Array<LeaderboardEntry & { isBot: true }> = [];
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysBack = 28;

  for (let d = daysBack; d >= 0; d--) {
    const dayDate = new Date(startOfToday.getTime() - d * 86400000);
    const dayKey = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, "0")}-${String(dayDate.getDate()).padStart(2, "0")}`;
    const dailyCount = d === daysBack ? 6 : 2 + (hashString(dayKey) % 2); // 2-3 new profiles per day

    for (let i = 0; i < dailyCount; i++) {
      const seed = hashString(`form-bot-${dayKey}-${i}`);
      // Spread join times realistically across the day (including classic 17:48-style slots!)
      const slotMinutes =
        i === 0
          ? 7 * 60 + (seed % 180)
          : i === 1
            ? 12 * 60 + (seed % 210)
            : 17 * 60 + 20 + (seed % 175); // e.g. 17:48, 18:15, 19:40

      const joinedAt = new Date(dayDate.getTime() + slotMinutes * 60_000);
      if (joinedAt.getTime() > now.getTime()) continue;

      const name = `${FIRST_NAMES[seed % FIRST_NAMES.length]} ${LAST_INITIALS[(seed >> 5) % LAST_INITIALS.length]}`;
      const ageHours = Math.max(0, (now.getTime() - joinedAt.getTime()) / 3600_000);
      const activeProfileFactor = 0.55 + ((seed % 70) / 100); // 0.55x .. 1.24x pacing

      // Realistic growth: ~1 workout every 1.7–3.2 days + steady XP
      const workoutsCount = Math.max(
        ageHours >= 0.35 ? 1 : 0,
        Math.floor((ageHours / 48) * activeProfileFactor)
      );
      const xpPerWorkout = 85 + (seed % 48);
      const totalXp = Math.min(5800, Math.round(workoutsCount * xpPerWorkout + (ageHours >= 1 ? (seed % 25) : 0)));

      // Weekly XP since Monday 00:00 of current week
      const mondayOffset = (now.getDay() === 0 ? 6 : now.getDay() - 1);
      const startOfWeek = new Date(startOfToday.getTime() - mondayOffset * 86400000);
      const hoursThisWeek = Math.max(
        0,
        (now.getTime() - Math.max(joinedAt.getTime(), startOfWeek.getTime())) / 3600_000
      );
      const weekWorkouts = Math.min(workoutsCount, Math.max(ageHours < 18 && ageHours >= 0.35 ? 1 : 0, Math.floor((hoursThisWeek / 42) * activeProfileFactor)));
      const weeklyXp = Math.min(totalXp, weekWorkouts * xpPerWorkout + (hoursThisWeek >= 12 ? (seed % 30) : 0));

      const league = getLeagueForXp(totalXp).league.id;
      const activeDays = Math.min(Math.max(1, Math.ceil(ageHours / 24)), Math.max(workoutsCount, Math.ceil(workoutsCount * 1.1)));

      bots.push({
        id: `b-${dayKey}-${i}`,
        displayName: name,
        weeklyXp,
        totalXp,
        league,
        workoutsCount,
        activeDays: workoutsCount > 0 ? activeDays : 0,
        joinedAtIso: joinedAt.toISOString(),
        joinedLabel: formatJoinedLabel(joinedAt, now),
        isBot: true,
      });
    }
  }

  return bots;
}
