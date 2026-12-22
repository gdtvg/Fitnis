import type { AppState, TrainingEnvironment, TrainingPlan, WorkoutLog } from "../types/fitness";
import { getDateKeyInTimezone, shiftDateKey, generateFriendCode } from "../lib/fitness-math";
import { getIsoWeekKey } from "../lib/science-and-xp";

export function createEmptyUserState(params: {
  uid: string;
  displayName: string;
  email?: string;
}): AppState {
  const timezone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
  const todayKey = getDateKeyInTimezone(new Date(), timezone);

  const defaultEnv: TrainingEnvironment = {
    id: "env-home-bodyweight",
    name: "Zuhause ohne Gewichte",
    preset: "home_bodyweight",
    equipment: ["bodyweight", "floor_mat"],
    durationMinutes: 35,
    daysPerWeek: 3,
    goal: "Gesundheit & Aufbau",
  };

  return {
    profile: {
      uid: params.uid,
      displayName: params.displayName || "Trainierende Person",
      email: params.email,
      unitSystem: "kg",
      language: "de",
      timezone,
      theme: "dark",
      annualWorkoutGoal: 120,
      proteinGoalGrams: 110,
      hydrationGoalMl: 2500,
      friendCode: generateFriendCode(params.uid),
      xp: 0,
      weeklyXp: 0,
      league: "bronze",
      streakDays: 0,
      prCelebrationsEnabled: true,
      takesCreatine: false,
      sharePublicLeaderboard: true,
      onboardingComplete: false,
      walkthroughCompleted: false,
      activeEnvironmentId: defaultEnv.id,
      activePlanId: "",
      privacy: {
        shareWorkouts: false,
        shareDays: false,
        shareXp: false,
        allowAiContext: true,
        saveChatHistory: false,
        notificationsEnabled: false,
        challengesEnabled: true,
        quietHours: "22:00 – 07:00",
      },
    },
    environments: [defaultEnv],
    plans: [],
    workouts: [],
    activeWorkout: null,
    nutritionLogs: [],
    hydrationLogs: [],
    supplementLogs: [],
    measurements: [],
    dailyTasks: [
      {
        id: `task-walk-${todayKey}`,
        dateKey: todayKey,
        title: "20 Minuten locker gehen",
        category: "walk",
        completed: false,
        xpReward: 15,
      },
      {
        id: `task-water-${todayKey}`,
        dateKey: todayKey,
        title: "Wasser trinken protokollieren",
        category: "hydration",
        completed: false,
        xpReward: 10,
      },
      {
        id: `task-mobility-${todayKey}`,
        dateKey: todayKey,
        title: "Kurze Mobilität oder Erholung einplanen",
        category: "recovery",
        completed: false,
        xpReward: 15,
      },
    ],
    restDayKeys: [],
    chatMessages: [],
    friends: [],
    groups: [],
  };
}

/**
 * Deterministic Demo-Mode data shown ONLY when a user explicitly opens the Demo-Modus preview.
 * Never injected into real authenticated Firebase accounts.
 */
export function createDemoState(): AppState {
  const timezone = "Europe/Berlin";
  const todayKey = getDateKeyInTimezone(new Date(), timezone);

  const environments: TrainingEnvironment[] = [
    {
      id: "env-gym",
      name: "Fitnessstudio",
      preset: "gym",
      equipment: ["bodyweight", "floor_mat", "dumbbells", "barbell", "bench", "cables", "machines"],
      durationMinutes: 55,
      daysPerWeek: 3,
      goal: "Muskelaufbau",
      notes: "Fokus auf saubere Technik, 1–2 RIR.",
    },
    {
      id: "env-home-weights",
      name: "Zuhause mit Kurzhanteln",
      preset: "home_weights",
      equipment: ["bodyweight", "floor_mat", "dumbbells", "resistance_bands", "chair_sturdy"],
      durationMinutes: 40,
      daysPerWeek: 3,
      goal: "Muskelaufbau",
    },
    {
      id: "env-home-bw",
      name: "Zuhause ohne Gewichte",
      preset: "home_bodyweight",
      equipment: ["bodyweight", "floor_mat", "table_sturdy"],
      durationMinutes: 30,
      daysPerWeek: 3,
      goal: "Konstanz & Gesundheit",
      notes: "Bei Tischrudern zuerst Stabilität prüfen.",
    },
  ];

  const basePlan: TrainingPlan = {
    id: "plan-demo-gk",
    name: "Ganzkörper Fundament (3×)",
    environmentId: "env-gym",
    goal: "Muskelaufbau",
    experience: "Mittel",
    rationale: "Drei ausgewogene Ganzkörper-Einheiten pro Woche decken alle großen Bewegungsmuster mit ausreichend Erholungszeit ab.",
    isActive: true,
    updatedAt: new Date().toISOString(),
    days: [
      {
        id: "day-0",
        dayIndex: 0,
        label: "Montag",
        isRestDay: false,
        focus: "Ganzkörper A · Kniebeuge & Druck",
        estimatedMinutes: 50,
        exercises: [
          { exerciseId: "goblet-squat", sets: 3, reps: "8–12", restSec: 90, rir: "1–2 RIR", progressionRule: "Bei 3×12 sauber +2 kg." },
          { exerciseId: "dumbbell-bench-press", sets: 3, reps: "8–12", restSec: 120, rir: "1–2 RIR", progressionRule: "Voller Umfang, ruhig absenken." },
          { exerciseId: "cable-row", sets: 3, reps: "10–12", restSec: 90, rir: "1–2 RIR", progressionRule: "Schulterblätter kontrolliert führen." },
          { exerciseId: "plank", sets: 3, reps: "40 Sek.", restSec: 45, rir: "Saubere Kontrolle", progressionRule: "+5 Sek., wenn ruhig geatmet." },
        ],
      },
      { id: "day-1", dayIndex: 1, label: "Dienstag", isRestDay: true, focus: "Erholungstag", estimatedMinutes: 0, exercises: [] },
      {
        id: "day-2",
        dayIndex: 2,
        label: "Mittwoch",
        isRestDay: false,
        focus: "Ganzkörper B · Hüfte & Zug",
        estimatedMinutes: 50,
        exercises: [
          { exerciseId: "romanian-deadlift", sets: 3, reps: "8–12", restSec: 120, rir: "1–2 RIR", progressionRule: "Neutraler Rücken, Dehnung kontrollieren." },
          { exerciseId: "overhead-press", sets: 3, reps: "8–12", restSec: 90, rir: "1–2 RIR", progressionRule: "Rumpfspannung halten." },
          { exerciseId: "dumbbell-row", sets: 3, reps: "10–12 je Seite", restSec: 75, rir: "1–2 RIR", progressionRule: "Ohne Schwung ziehen." },
          { exerciseId: "dumbbell-curl", sets: 3, reps: "10–14", restSec: 60, rir: "1–2 RIR", progressionRule: "Volle Streckung unten." },
        ],
      },
      { id: "day-3", dayIndex: 3, label: "Donnerstag", isRestDay: true, focus: "Erholungstag", estimatedMinutes: 0, exercises: [] },
      {
        id: "day-4",
        dayIndex: 4,
        label: "Freitag",
        isRestDay: false,
        focus: "Ganzkörper C · Stabilität & Balance",
        estimatedMinutes: 45,
        exercises: [
          { exerciseId: "reverse-lunge", sets: 3, reps: "8–10 je Seite", restSec: 75, rir: "2 RIR", progressionRule: "Sicherer Stand vor Tempo." },
          { exerciseId: "pushup", sets: 3, reps: "10–15", restSec: 75, rir: "1–2 RIR", progressionRule: "Kontrolliertes Absenken." },
          { exerciseId: "band-pull-apart", sets: 3, reps: "12–18", restSec: 45, rir: "2 RIR", progressionRule: "Ohne Nackenanspannung." },
          { exerciseId: "cat-cow", sets: 2, reps: "8 ruhige Züge", restSec: 30, rir: "Leicht & locker", progressionRule: "Ruhig atmen." },
        ],
      },
      { id: "day-5", dayIndex: 5, label: "Samstag", isRestDay: true, focus: "Aktive Erholung", estimatedMinutes: 0, exercises: [] },
      { id: "day-6", dayIndex: 6, label: "Sonntag", isRestDay: true, focus: "Erholungstag", estimatedMinutes: 0, exercises: [] },
    ],
  };

  // Deterministic past workouts across the recent weeks for meaningful year heatmap & progression charts
  const offsets = [2, 4, 6, 9, 11, 14, 16, 18, 21, 24, 27, 30, 34, 38, 42, 46];
  const restOffsets = [1, 3, 5, 7, 8, 10, 12];
  const workouts: WorkoutLog[] = offsets.map((daysAgo, i) => {
    const dk = shiftDateKey(todayKey, -daysAgo);
    const weight = 18 + Math.floor((offsets.length - i) / 3) * 2;
    return {
      id: `demo-w-${i}`,
      title: i % 2 === 0 ? "Ganzkörper A" : "Ganzkörper B",
      dateKey: dk,
      environmentId: "env-gym",
      durationSeconds: 2640 + (i % 4) * 240,
      totalSets: 12,
      totalVolumeKg: 1850 + (offsets.length - i) * 65,
      rpe: 7.5 + (i % 2) * 0.5,
      status: "completed",
      xpEarned: 96,
      createdAt: `${dk}T17:30:00.000Z`,
      exercises: [
        {
          exerciseId: "goblet-squat",
          name: "Goblet Squat",
          sets: [
            { id: `s1-${i}`, reps: 10, weightKg: weight, rir: 2, done: true },
            { id: `s2-${i}`, reps: 10, weightKg: weight, rir: 2, done: true },
            { id: `s3-${i}`, reps: 11, weightKg: weight, rir: 1, done: true },
          ],
        },
        {
          exerciseId: "dumbbell-bench-press",
          name: "Kurzhantel-Bankdrücken",
          sets: [
            { id: `b1-${i}`, reps: 10, weightKg: weight - 2, rir: 2, done: true },
            { id: `b2-${i}`, reps: 10, weightKg: weight - 2, rir: 2, done: true },
            { id: `b3-${i}`, reps: 9, weightKg: weight - 2, rir: 1, done: true },
          ],
        },
      ],
    };
  });

  const restDayKeys = restOffsets.map((d) => shiftDateKey(todayKey, -d));

  return {
    profile: {
      uid: "demo-local",
      displayName: "Demo-Profil",
      unitSystem: "kg",
      language: "de",
      timezone,
      theme: "dark",
      annualWorkoutGoal: 150,
      proteinGoalGrams: 120,
      hydrationGoalMl: 2500,
      friendCode: "FORM-DEMO1",
      xp: 1536,
      weeklyXp: 285,
      weeklyXpKey: getIsoWeekKey(new Date()),
      league: "gold",
      streakDays: 6,
      age: 26,
      weightKg: 75.9,
      heightCm: 180,
      sex: "male",
      fitnessGoal: "muscle_gain",
      experienceLevel: "Mittel",
      daysPerWeek: 3,
      prCelebrationsEnabled: true,
      takesCreatine: false,
      sharePublicLeaderboard: true,
      onboardingComplete: true,
      walkthroughCompleted: true,
      activeEnvironmentId: "env-gym",
      activePlanId: basePlan.id,
      privacy: {
        shareWorkouts: true,
        shareDays: true,
        shareXp: false,
        allowAiContext: true,
        saveChatHistory: false,
        notificationsEnabled: false,
        challengesEnabled: true,
        quietHours: "22:00 – 07:00",
      },
    },
    environments,
    plans: [basePlan],
    workouts,
    activeWorkout: null,
    nutritionLogs: [
      {
        id: "demo-n-1",
        dateKey: todayKey,
        time: "08:20",
        name: "Skyr mit Beeren & Haferflocken",
        proteinGrams: 34,
        calories: 420,
        carbsGrams: 52,
        fatGrams: 6,
        isEstimate: true,
      },
      {
        id: "demo-n-2",
        dateKey: todayKey,
        time: "13:05",
        name: "Linsencurry mit Tofu & Reis",
        proteinGrams: 31,
        calories: 610,
        carbsGrams: 76,
        fatGrams: 15,
        isEstimate: true,
      },
    ],
    hydrationLogs: [
      { id: "demo-h-1", dateKey: todayKey, time: "09:00", label: "Wasser", amountMl: 500 },
      { id: "demo-h-2", dateKey: todayKey, time: "12:30", label: "Wasser", amountMl: 500 },
      { id: "demo-h-3", dateKey: todayKey, time: "15:10", label: "Tee ungesüßt", amountMl: 350 },
    ],
    supplementLogs: [
      {
        id: "demo-s-1",
        dateKey: todayKey,
        time: "08:30",
        product: "Kreatin-Monohydrat",
        amount: "Eigene Menge notiert",
        note: "Nach dem Frühstück eingetragen",
      },
    ],
    measurements: [
      { id: "demo-m-1", dateKey: shiftDateKey(todayKey, -28), weightKg: 76.4, note: "Privat" },
      { id: "demo-m-2", dateKey: shiftDateKey(todayKey, -14), weightKg: 76.1, note: "Privat" },
      { id: "demo-m-3", dateKey: todayKey, weightKg: 75.9, note: "Privat" },
    ],
    dailyTasks: [
      { id: "demo-t-1", dateKey: todayKey, title: "Geplante Einheit oder Mobilität abschließen", category: "workout", completed: false, xpReward: 40 },
      { id: "demo-t-2", dateKey: todayKey, title: "25 Min. Spaziergang an der Luft", category: "walk", completed: true, xpReward: 15 },
      { id: "demo-t-3", dateKey: todayKey, title: "Trinkmenge protokollieren", category: "hydration", completed: true, xpReward: 10 },
    ],
    restDayKeys,
    chatMessages: [
      {
        id: "demo-c-1",
        role: "assistant",
        text: "Willkommen im FORM Coach. Du kannst mir auf Deutsch schreiben oder sprechen – zum Beispiel „Ich habe 3 Sätze mit 12 Wiederholungen und 20 Kilo gemacht“ oder „Ich habe 1 Liter Wasser getrunken“. Ich zeige dir vor jedem Speichern immer erst eine Vorschau.",
        createdAt: new Date().toISOString(),
      },
    ],
    friends: [
      {
        id: "demo-f-1",
        displayName: "Lukas M.",
        status: "accepted",
        workoutsCount: 19,
        activeDays: 24,
        xp: undefined,
        sharedFieldsLabel: "Workouts · Trainingstage",
      },
      {
        id: "demo-f-2",
        displayName: "Hannah K.",
        status: "pending_incoming",
        sharedFieldsLabel: "Wartet auf deine Zustimmung",
      },
    ],
    groups: [
      {
        id: "demo-g-1",
        name: "Frühling Konstanz",
        startDate: "2026-03-01",
        endDate: "2026-05-31",
        metric: "days",
        membersCount: 3,
      },
    ],
  };
}
