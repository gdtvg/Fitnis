import { useEffect, useMemo, useRef, useState } from "react";
import { GlassProvider, ThemeScope } from "@lenso/ui";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  Activity,
  Apple,
  BarChart3,
  Dumbbell,
  UserCircle2,
  WifiOff,
} from "lucide-react";
import { auth, googleProvider, testConnection } from "@/src/lib/firebase";
import { isAdminEmail } from "@/src/lib/auth-role";
import { createDemoState, createEmptyUserState } from "@/src/data/demo-data";
import { EXERCISE_BY_ID } from "@/src/data/exercises";
import {
  adaptPlanToEnvironment,
  calculateStreakDays,
  FITNESS_GOAL_LABELS,
  generateWeeklyPlan,
  getDateKeyInTimezone,
  sanitizeGeneratedPlan,
} from "@/src/lib/fitness-math";
import { getIsoWeekKey, getLeagueForXp } from "@/src/lib/science-and-xp";
import { getCatalogExercises } from "@/src/lib/exercise-catalog";
import { buildWorkoutAnalysisMetrics } from "@/src/lib/hypertrophy-engine";
import {
  clearDemoCache,
  loadDemoCache,
  loadUserDataFromFirestore,
  persistChatMessage,
  persistEnvironment,
  persistHydration,
  persistMeasurement,
  persistNutrition,
  persistPlan,
  persistProfilePatch,
  persistSupplement,
  persistWorkout,
  removeUserDoc,
  saveDemoCache,
  saveOfflineWorkoutDraft,
} from "@/src/services/firestore-sync";
import { useOnlineStatus } from "@/src/hooks/usePWAInstall";
import type {
  AppState,
  BodyMeasurement,
  ChatMessage,
  CoachSuggestedAction,
  FriendRecord,
  HydrationLog,
  MainTab,
  NutritionLog,
  PlanDay,
  PrivacySettings,
  SupplementLog,
  TrainingEnvironment,
  TrainingPlan,
  WorkoutLog,
} from "@/src/types/fitness";
import { WelcomeView } from "@/src/features/WelcomeView";
import { TodayView } from "@/src/features/TodayView";
import { TrainingView } from "@/src/features/TrainingView";
import { ActiveWorkoutSheet } from "@/src/features/ActiveWorkoutSheet";
import { ProgressView } from "@/src/features/ProgressView";
import { NutritionView } from "@/src/features/NutritionView";
import { ProfileView } from "@/src/features/ProfileView";
import { OnboardingWalkthrough } from "@/src/features/OnboardingWalkthrough";

const NAV_ITEMS: Array<{ id: MainTab; label: string; icon: typeof Activity }> = [
  { id: "heute", label: "Heute", icon: Activity },
  { id: "training", label: "Training", icon: Dumbbell },
  { id: "fortschritt", label: "Fortschritt", icon: BarChart3 },
  { id: "ernaehrung", label: "Ernährung", icon: Apple },
  { id: "profil", label: "Profil", icon: UserCircle2 },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isDemo, setIsDemo] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("autostart") === "1";
  });
  const [state, setState] = useState<AppState | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      return loadDemoCache() || createDemoState();
    }
    return null;
  });

  const [tab, setTab] = useState<MainTab>("heute");
  const [workoutSheetOpen, setWorkoutSheetOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [analyzingWorkoutId, setAnalyzingWorkoutId] = useState<string | null>(null);
  const [showWalkthroughEditor, setShowWalkthroughEditor] = useState(false);
  const [generatingAiPlan, setGeneratingAiPlan] = useState(false);
  const pendingDisplayNameRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2800);
  };

  // Probe server health (no secret leaked)
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setGeminiConfigured(Boolean(d?.geminiConfigured)))
      .catch(() => setGeminiConfigured(false));
  }, []);

  // Initialize Firebase connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        setIsDemo(false);
        const preferredName =
          pendingDisplayNameRef.current ||
          fbUser.displayName ||
          fbUser.email?.split("@")[0] ||
          "Nutzer";
        pendingDisplayNameRef.current = null;
        const fallback = createEmptyUserState({
          uid: fbUser.uid,
          displayName: preferredName,
          email: fbUser.email || undefined,
        });
        try {
          const loaded = await loadUserDataFromFirestore(fbUser.uid, fallback);
          setState(loaded);
        } catch {
          setState(fallback);
          showToast("Cloud-Daten konnten nicht geladen werden. Prüfe deine Verbindung.");
        }
      } else {
        setState((prev) => (isDemo ? prev || loadDemoCache() || createDemoState() : null));
      }
      setAuthReady(true);
    });
    return unsub;
  }, [isDemo]);

  // Persist demo cache when in Demo Mode
  useEffect(() => {
    if (isDemo && state) {
      saveDemoCache(state);
    }
  }, [isDemo, state]);

  // Sync theme attribute across Lenso ThemeScope and Tailwind .dark class
  const themeSetting = state?.profile.theme || "dark";
  const resolvedTheme: "dark" | "light" =
    themeSetting === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : themeSetting;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.setAttribute("data-theme", resolvedTheme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", resolvedTheme === "dark" ? "#0a0a0c" : "#f5f5f7");
    }
  }, [resolvedTheme]);

  // Previous performance map for Active Workout hints
  const previousByExercise = useMemo(() => {
    const map = new Map<string, string>();
    if (!state) return map;
    for (const w of state.workouts) {
      for (const ex of w.exercises) {
        if (map.has(ex.exerciseId)) continue;
        const done = ex.sets.find((s) => s.done);
        if (done) {
          map.set(
            ex.exerciseId,
            ex.isTimed
              ? `${done.durationSec ?? 30} Sek.`
              : ex.isBodyweight
                ? `${done.reps} Wdh.`
                : `${done.weightKg} kg × ${done.reps}`
          );
        }
      }
    }
    return map;
  }, [state]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Anmeldung fehlgeschlagen.";
      setAuthError(
        msg.includes("popup-closed-by-user")
          ? "Anmeldung abgebrochen."
          : "Google-Anmeldung konnte nicht abgeschlossen werden. Bitte versuche es erneut."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (
    mode: "login" | "register" | "reset",
    email: string,
    password: string,
    displayName?: string
  ) => {
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      if (mode === "reset") {
        await sendPasswordResetEmail(auth, email);
        setAuthNotice("Wenn ein Konto existiert, wurde ein Link zum Zurücksetzen gesendet.");
      } else if (mode === "register") {
        const cleanedName = (displayName || "").trim();
        pendingDisplayNameRef.current = cleanedName || null;
        try {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          if (cleanedName) {
            await updateProfile(cred.user, { displayName: cleanedName }).catch(() => undefined);
          }
          await sendEmailVerification(cred.user).catch(() => undefined);
          setAuthNotice("Konto erstellt. Bitte bestätige deine E-Mail-Adresse über den zugesendeten Link.");
        } catch (regErr) {
          pendingDisplayNameRef.current = null;
          throw regErr;
        }
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code.includes("operation-not-allowed")) {
        setAuthError(
          "E-Mail/Passwort-Anmeldung ist in der Firebase Console noch nicht aktiviert. Aktiviere den Anbieter einmalig unter Authentication → Sign-in method."
        );
      } else if (code.includes("weak-password")) {
        setAuthError("Bitte wähle ein stärkeres Passwort (mindestens 6 Zeichen).");
      } else if (code.includes("invalid-email")) {
        setAuthError("Bitte gib eine gültige E-Mail-Adresse ein.");
      } else if (code.includes("too-many-requests")) {
        setAuthError("Zu viele Versuche. Bitte warte kurz und versuche es erneut.");
      } else if (
        code.includes("invalid-credential") ||
        code.includes("wrong-password") ||
        code.includes("user-not-found")
      ) {
        setAuthError("E-Mail-Adresse oder Passwort stimmt nicht.");
      } else if (code.includes("email-already-in-use")) {
        setAuthError("Diese E-Mail-Adresse ist bereits registriert. Wechsle auf „Anmelden“ oder nutze „Passwort vergessen?“.");
      } else {
        setAuthError("Anmeldung fehlgeschlagen. Prüfe deine Eingaben.");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendVerificationEmail = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      showToast("Bestätigungs-E-Mail wurde gesendet.");
    } catch {
      showToast("E-Mail konnte gerade nicht gesendet werden.");
    }
  };

  const handleStartDemo = () => {
    setIsDemo(true);
    setState(loadDemoCache() || createDemoState());
    setTab("heute");
  };

  const handleStartWorkout = (day?: PlanDay) => {
    if (!state) return;
    const todayKey = getDateKeyInTimezone(new Date(), state.profile.timezone);
    const exercises = (day?.exercises || []).map((slot) => {
      const def = EXERCISE_BY_ID.get(slot.exerciseId);
      return {
        exerciseId: slot.exerciseId,
        name: def?.name || slot.exerciseId,
        isBodyweight: def?.isBodyweight,
        isTimed: def?.isTimed,
        sets: Array.from({ length: slot.sets }, (_, i) => ({
          id: `s-${Date.now().toString(36)}-${i}`,
          reps: def?.isTimed ? 1 : 10,
          weightKg: def?.isBodyweight ? 0 : 16,
          durationSec: def?.isTimed ? 35 : undefined,
          rir: 2,
          done: false,
        })),
      };
    });

    const newWorkout: WorkoutLog = {
      id: `w-${Date.now().toString(36)}`,
      title: day?.focus || "Freies Training",
      dateKey: todayKey,
      environmentId: state.profile.activeEnvironmentId,
      planDayId: day?.id,
      durationSeconds: 0,
      totalSets: 0,
      totalVolumeKg: 0,
      exercises: exercises.length
        ? exercises
        : [
            {
              exerciseId: "bodyweight-squat",
              name: "Kniebeuge (Körpergewicht)",
              isBodyweight: true,
              sets: [
                { id: `s-${Date.now().toString(36)}-0`, reps: 12, weightKg: 0, rir: 2, done: false },
                { id: `s-${Date.now().toString(36)}-1`, reps: 12, weightKg: 0, rir: 2, done: false },
              ],
            },
          ],
      status: "in_progress",
      createdAt: new Date().toISOString(),
    };
    saveOfflineWorkoutDraft(newWorkout);
    setState({ ...state, activeWorkout: newWorkout });
    setWorkoutSheetOpen(true);
  };

  const handleFinishWorkout = (completed: WorkoutLog) => {
    if (!state) return;
    saveOfflineWorkoutDraft(null);
    setWorkoutSheetOpen(false);
    const earned = completed.xpEarned || 0;
    const nextXp = (state.profile.xp || 0) + earned;
    const weekKey = getIsoWeekKey();
    const prevWeekly =
      state.profile.weeklyXpKey === weekKey ? state.profile.weeklyXp || 0 : 0;
    const nextWeeklyXp = prevWeekly + earned;
    const nextLeague = getLeagueForXp(nextXp).league.id;

    setState({
      ...state,
      activeWorkout: null,
      workouts: [completed, ...state.workouts],
      profile: {
        ...state.profile,
        xp: nextXp,
        weeklyXp: nextWeeklyXp,
        weeklyXpKey: weekKey,
        league: nextLeague,
      },
    });
    if (user && !isDemo) {
      void persistWorkout(user.uid, completed).catch(() =>
        showToast("Offline gespeichert – Synchronisation folgt.")
      );
      void persistProfilePatch(user.uid, {
        xp: nextXp,
        weeklyXp: nextWeeklyXp,
        weeklyXpKey: weekKey,
        league: nextLeague,
      }).catch(() => undefined);
    }
    showToast(earned > 0 ? `Workout gespeichert (+${earned} XP).` : "Workout gespeichert.");
  };

  const handleUpdateProfile = (patch: Partial<AppState["profile"]>) => {
    if (!state) return;
    setState({ ...state, profile: { ...state.profile, ...patch } });
    if (user && !isDemo) {
      void persistProfilePatch(user.uid, {
        displayName: patch.displayName,
        unitSystem: patch.unitSystem,
        language: patch.language,
        timezone: patch.timezone,
        theme: patch.theme,
        annualWorkoutGoal: patch.annualWorkoutGoal,
        proteinGoalGrams: patch.proteinGoalGrams,
        hydrationGoalMl: patch.hydrationGoalMl,
        onboardingComplete: patch.onboardingComplete,
        walkthroughCompleted: patch.walkthroughCompleted,
        prCelebrationsEnabled: patch.prCelebrationsEnabled,
        takesCreatine: patch.takesCreatine,
        customProteinPerKg: patch.customProteinPerKg,
        sharePublicLeaderboard: patch.sharePublicLeaderboard,
        age: patch.age,
        weightKg: patch.weightKg,
        heightCm: patch.heightCm,
        sex: patch.sex,
        fitnessGoal: patch.fitnessGoal,
        experienceLevel: patch.experienceLevel,
        daysPerWeek: patch.daysPerWeek,
        sessionMinutes: patch.sessionMinutes,
        restrictions: patch.restrictions,
        focusMuscles: patch.focusMuscles,
      }).catch(() => undefined);
    }
  };

  const handleCompleteWalkthrough = (result: {
    profilePatch: Partial<AppState["profile"]>;
    environment: TrainingEnvironment;
    plan: TrainingPlan;
    initialWeightKg?: number;
  }) => {
    if (!state) return;
    const todayKey = getDateKeyInTimezone(new Date(), state.profile.timezone);
    const hasEnv = state.environments.some((e) => e.id === result.environment.id);
    const nextEnvs = hasEnv
      ? state.environments.map((e) => (e.id === result.environment.id ? result.environment : e))
      : [...state.environments, result.environment];

    const newMeasurement: BodyMeasurement | null =
      typeof result.initialWeightKg === "number"
        ? {
            id: `m-${Date.now().toString(36)}`,
            dateKey: todayKey,
            weightKg: result.initialWeightKg,
            note: "Aus dem Walkthrough",
          }
        : null;

    setState({
      ...state,
      profile: {
        ...state.profile,
        ...result.profilePatch,
        activeEnvironmentId: result.environment.id,
        activePlanId: result.plan.id,
        onboardingComplete: true,
        walkthroughCompleted: true,
      },
      environments: nextEnvs,
      plans: [result.plan, ...state.plans.map((p) => ({ ...p, isActive: false }))],
      measurements: newMeasurement ? [newMeasurement, ...state.measurements] : state.measurements,
    });

    if (user && !isDemo) {
      void persistProfilePatch(user.uid, {
        unitSystem: result.profilePatch.unitSystem,
        annualWorkoutGoal: result.profilePatch.annualWorkoutGoal,
        proteinGoalGrams: result.profilePatch.proteinGoalGrams,
        hydrationGoalMl: result.profilePatch.hydrationGoalMl,
        onboardingComplete: true,
        walkthroughCompleted: true,
        age: result.profilePatch.age,
        weightKg: result.profilePatch.weightKg,
        heightCm: result.profilePatch.heightCm,
        sex: result.profilePatch.sex,
        fitnessGoal: result.profilePatch.fitnessGoal,
        experienceLevel: result.profilePatch.experienceLevel,
        daysPerWeek: result.profilePatch.daysPerWeek,
        sessionMinutes: result.profilePatch.sessionMinutes,
        restrictions: result.profilePatch.restrictions,
        focusMuscles: result.profilePatch.focusMuscles,
      }).catch(() => undefined);
      void persistEnvironment(user.uid, result.environment).catch(() => undefined);
      void persistPlan(user.uid, result.plan).catch(() => undefined);
      if (newMeasurement) {
        void persistMeasurement(user.uid, newMeasurement).catch(() => undefined);
      }
    }

    setShowWalkthroughEditor(false);
    setTab("training");
    showToast("Dein Profil & Trainingsplan sind bereit.");
  };

  const handleGenerateAiPlan = async () => {
    if (!state) return;
    const activeEnv =
      state.environments.find((e) => e.id === state.profile.activeEnvironmentId) ||
      state.environments[0];
    if (!activeEnv) return;

    const goalLabel = state.profile.fitnessGoal
      ? FITNESS_GOAL_LABELS[state.profile.fitnessGoal]
      : activeEnv.goal || "Muskelaufbau";
    const experience = state.profile.experienceLevel || "Einsteiger";
    const daysPerWeek = state.profile.daysPerWeek || activeEnv.daysPerWeek || 3;
    const sessionMinutes = state.profile.sessionMinutes || activeEnv.durationMinutes || 45;
    const catalog = getCatalogExercises();

    const applyPlan = (plan: TrainingPlan, notice: string) => {
      setState((prev) =>
        prev
          ? {
              ...prev,
              plans: [plan, ...prev.plans.map((p) => ({ ...p, isActive: false }))],
              profile: { ...prev.profile, activePlanId: plan.id },
            }
          : prev
      );
      if (user && !isDemo) void persistPlan(user.uid, plan).catch(() => undefined);
      showToast(notice);
    };

    setGeneratingAiPlan(true);
    try {
      const resp = await fetch("/api/gemini/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          environmentName: activeEnv.name,
          equipment: activeEnv.equipment,
          profile: {
            age: state.profile.age,
            weightKg: state.profile.weightKg,
            heightCm: state.profile.heightCm,
            sex: state.profile.sex,
            goalLabel,
            experienceLevel: experience,
            daysPerWeek,
            sessionMinutes,
            restrictions: state.profile.restrictions || "",
            focusMuscles: state.profile.focusMuscles || [],
          },
        }),
      });
      const data = await resp.json();
      const sanitized =
        resp.ok && data?.plan
          ? sanitizeGeneratedPlan(data.plan, catalog, activeEnv, {
              goalLabel,
              experience,
              daysPerWeek,
            })
          : null;

      if (sanitized) {
        applyPlan(sanitized, `KI-Plan „${sanitized.name}“ erstellt.`);
        return;
      }

      const fallback = generateWeeklyPlan(
        {
          name: `${goalLabel} · ${activeEnv.name}`,
          environment: activeEnv,
          goal: goalLabel,
          experience,
          daysPerWeek,
        },
        catalog
      );
      applyPlan(fallback, "Passender Plan lokal erstellt (KI war nicht erreichbar).");
    } catch {
      const fallback = generateWeeklyPlan(
        {
          name: `${goalLabel} · ${activeEnv.name}`,
          environment: activeEnv,
          goal: goalLabel,
          experience,
          daysPerWeek,
        },
        catalog
      );
      applyPlan(fallback, "Passender Plan lokal erstellt.");
    } finally {
      setGeneratingAiPlan(false);
    }
  };

  const handleUpdatePrivacy = (patch: Partial<PrivacySettings>) => {
    if (!state) return;
    setState({
      ...state,
      profile: { ...state.profile, privacy: { ...state.profile.privacy, ...patch } },
    });
    showToast("Datenschutzeinstellung aktualisiert.");
  };

  const handleAddNutrition = (entry: NutritionLog) => {
    if (!state) return;
    setState({ ...state, nutritionLogs: [entry, ...state.nutritionLogs] });
    if (user && !isDemo) void persistNutrition(user.uid, entry).catch(() => undefined);
    showToast("Mahlzeit eingetragen.");
  };

  const handleAddHydration = (entry: HydrationLog) => {
    if (!state) return;
    setState({ ...state, hydrationLogs: [entry, ...state.hydrationLogs] });
    if (user && !isDemo) void persistHydration(user.uid, entry).catch(() => undefined);
    showToast(`+${entry.amountMl} ml protokolliert.`);
  };

  const handleAddSupplement = (entry: SupplementLog) => {
    if (!state) return;
    setState({ ...state, supplementLogs: [entry, ...state.supplementLogs] });
    if (user && !isDemo) void persistSupplement(user.uid, entry).catch(() => undefined);
    showToast("Supplement-Eintrag gespeichert.");
  };

  const handleAddMeasurement = (entry: BodyMeasurement) => {
    if (!state) return;
    setState({ ...state, measurements: [entry, ...state.measurements] });
    if (user && !isDemo) void persistMeasurement(user.uid, entry).catch(() => undefined);
    showToast("Messwert privat gespeichert.");
  };

  const handleConfirmCoachAction = (msgId: string, action: CoachSuggestedAction) => {
    if (!state) return;
    const todayKey = getDateKeyInTimezone(new Date(), state.profile.timezone);
    const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date());

    if (action.type === "log_hydration" && action.amountMl) {
      handleAddHydration({
        id: `h-${Date.now().toString(36)}`,
        dateKey: todayKey,
        time,
        label: action.label || "Wasser",
        amountMl: Math.round(action.amountMl),
      });
    } else if (action.type === "log_nutrition" && action.name) {
      handleAddNutrition({
        id: `n-${Date.now().toString(36)}`,
        dateKey: todayKey,
        time,
        name: action.name,
        proteinGrams: Number(action.proteinGrams || 0),
        calories: action.calories ? Number(action.calories) : undefined,
        isEstimate: true,
      });
    } else if (action.type === "log_workout_set" && action.exerciseName) {
      const setsCount = Math.max(1, Math.min(20, Math.round(Number(action.sets || 1))));
      const repsCount = Math.max(1, Math.min(100, Math.round(Number(action.reps || 10))));
      const weight = Math.max(0, Number(action.weightKg || 0));
      const log: WorkoutLog = {
        id: `w-${Date.now().toString(36)}`,
        title: `Kurzlog: ${action.exerciseName}`,
        dateKey: todayKey,
        durationSeconds: setsCount * 90,
        totalSets: setsCount,
        totalVolumeKg: setsCount * repsCount * weight,
        status: "completed",
        createdAt: new Date().toISOString(),
        exercises: [
          {
            exerciseId: "custom",
            name: action.exerciseName,
            sets: Array.from({ length: setsCount }, (_, i) => ({
              id: `cs-${i}`,
              reps: repsCount,
              weightKg: weight,
              rir: action.rir,
              done: true,
            })),
          },
        ],
      };
      handleFinishWorkout(log);
    } else if (action.type === "adapt_plan" && action.targetPreset) {
      const env = state.environments.find((e) => e.preset === action.targetPreset);
      const activePlan = state.plans.find((p) => p.id === state.profile.activePlanId) || state.plans[0];
      if (env && activePlan) {
        const { adaptedPlan } = adaptPlanToEnvironment(
          activePlan,
          env,
          Array.from(EXERCISE_BY_ID.values())
        );
        setState((prev) =>
          prev
            ? {
                ...prev,
                plans: [adaptedPlan, ...prev.plans.map((p) => ({ ...p, isActive: false }))],
                profile: { ...prev.profile, activeEnvironmentId: env.id, activePlanId: adaptedPlan.id },
              }
            : prev
        );
        showToast(`Plan an „${env.name}“ angepasst.`);
      }
    }

    setState((prev) =>
      prev
        ? {
            ...prev,
            chatMessages: prev.chatMessages.map((m) =>
              m.id === msgId ? { ...m, actionConfirmed: true } : m
            ),
          }
        : prev
    );
  };

  const handleAnalyzeWorkout = async (workout: WorkoutLog) => {
    setAnalyzingWorkoutId(workout.id);
    try {
      const metrics = state
        ? buildWorkoutAnalysisMetrics(workout, state.workouts, state.profile)
        : null;
      const resp = await fetch("/api/gemini/analyze-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workout, metrics }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        showToast(data.error || "KI-Auswertung gerade nicht verfügbar.");
        return;
      }
      const updated = { ...workout, aiAnalysis: data.analysis };
      setState((prev) =>
        prev
          ? { ...prev, workouts: prev.workouts.map((w) => (w.id === workout.id ? updated : w)) }
          : prev
      );
      if (user && !isDemo) void persistWorkout(user.uid, updated).catch(() => undefined);
    } catch {
      showToast("KI-Auswertung fehlgeschlagen.");
    } finally {
      setAnalyzingWorkoutId(null);
    }
  };

  const handleExportData = () => {
    if (!state) return;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `form-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Export gestartet.");
  };

  const handleSignOut = async () => {
    if (isDemo) {
      setIsDemo(false);
      setState(null);
      return;
    }
    await signOut(auth);
    setState(null);
  };

  const handleDeleteAccount = async () => {
    if (isDemo) {
      clearDemoCache();
      setState(createDemoState());
      showToast("Demo-Daten zurückgesetzt.");
      return;
    }
    if (!user) return;
    try {
      await deleteUser(user);
      setState(null);
      showToast("Konto gelöscht.");
    } catch {
      showToast("Bitte melde dich kurz erneut an, um das Konto sicher zu löschen.");
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--form-surface-0)] text-sm text-[var(--form-ink-secondary)]">
        FORM wird geladen…
      </div>
    );
  }

  return (
    <GlassProvider>
      <ThemeScope theme={resolvedTheme}>
        {!state ? (
          <WelcomeView
            authError={authError}
            authNotice={authNotice}
            loading={authLoading}
            onGoogleSignIn={handleGoogleSignIn}
            onEmailAuth={handleEmailAuth}
            onStartDemo={handleStartDemo}
          />
        ) : (!isDemo && state.profile.walkthroughCompleted !== true) || showWalkthroughEditor ? (
          <OnboardingWalkthrough
            profile={state.profile}
            environments={state.environments}
            isMandatory={!isDemo && state.profile.walkthroughCompleted !== true}
            geminiConfigured={geminiConfigured}
            onCancel={
              !isDemo && state.profile.walkthroughCompleted !== true
                ? undefined
                : () => setShowWalkthroughEditor(false)
            }
            onComplete={handleCompleteWalkthrough}
          />
        ) : (
          <div className="flex min-h-[100dvh] bg-[var(--form-surface-0)] text-[var(--form-ink-primary)]">
            {/* Desktop Sidebar */}
            <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--form-border)] bg-[var(--form-surface-1)]/80 px-4 py-6 lg:flex">
              <div className="px-3 text-xl font-semibold tracking-tight">FORM</div>
              <nav aria-label="Hauptnavigation" className="mt-8 flex-1 space-y-1">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                        active
                          ? "bg-[var(--form-accent)]/14 text-[var(--form-accent)]"
                          : "text-[var(--form-ink-secondary)] hover:bg-[var(--form-surface-2)] hover:text-[var(--form-ink-primary)]"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="px-3 text-xs text-[var(--form-ink-tertiary)]">
                {isDemo ? "Demo-Modus aktiv" : "Privat · Cloud Sync"}
              </div>
            </aside>

            {/* Main Content */}
            <main className="min-w-0 flex-1 overflow-x-hidden pb-24 lg:pb-10">
              {!isOnline && (
                <div className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                  Offline-Modus – Änderungen werden lokal zwischengespeichert.
                </div>
              )}

              <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                {tab === "heute" && (
                  <TodayView
                    state={state}
                    isDemo={isDemo}
                    onStartWorkout={handleStartWorkout}
                    onResumeWorkout={() => setWorkoutSheetOpen(true)}
                    onToggleTask={(taskId) =>
                      setState({
                        ...state,
                        dailyTasks: state.dailyTasks.map((t) =>
                          t.id === taskId ? { ...t, completed: !t.completed } : t
                        ),
                      })
                    }
                    onMarkRestDay={(dk) => {
                      setState({
                        ...state,
                        restDayKeys: Array.from(new Set([...state.restDayKeys, dk])),
                      });
                      showToast("Als Erholungstag markiert.");
                    }}
                    onNavigate={setTab}
                  />
                )}

                {tab === "training" && (
                  <TrainingView
                    state={state}
                    onStartWorkout={handleStartWorkout}
                    onSaveEnvironment={(env: TrainingEnvironment) => {
                      setState({ ...state, environments: [...state.environments, env] });
                      if (user && !isDemo) void persistEnvironment(user.uid, env).catch(() => undefined);
                      showToast(`Umgebung „${env.name}“ gespeichert.`);
                    }}
                    onDeleteEnvironment={(envId) => {
                      const next = state.environments.filter((e) => e.id !== envId);
                      setState({
                        ...state,
                        environments: next,
                        profile: {
                          ...state.profile,
                          activeEnvironmentId:
                            state.profile.activeEnvironmentId === envId
                              ? next[0]?.id || ""
                              : state.profile.activeEnvironmentId,
                        },
                      });
                      if (user && !isDemo) void removeUserDoc(user.uid, "trainingEnvironments", envId).catch(() => undefined);
                    }}
                    onSwitchEnvironment={(envId, _adapt, newPlan) => {
                      setState({
                        ...state,
                        plans: newPlan
                          ? [newPlan, ...state.plans.map((p) => ({ ...p, isActive: false }))]
                          : state.plans,
                        profile: {
                          ...state.profile,
                          activeEnvironmentId: envId,
                          activePlanId: newPlan ? newPlan.id : state.profile.activePlanId,
                        },
                      });
                      if (user && !isDemo && newPlan) {
                        void persistPlan(user.uid, newPlan).catch(() => undefined);
                      }
                      showToast("Umgebung gewechselt & Plan angepasst.");
                    }}
                    onAddPlan={(plan: TrainingPlan) => {
                      setState({
                        ...state,
                        plans: [plan, ...state.plans.map((p) => ({ ...p, isActive: false }))],
                        profile: { ...state.profile, activePlanId: plan.id },
                      });
                      if (user && !isDemo) void persistPlan(user.uid, plan).catch(() => undefined);
                      showToast(`Plan „${plan.name}“ erstellt.`);
                    }}
                    onSetActivePlan={(planId) =>
                      setState({
                        ...state,
                        plans: state.plans.map((p) => ({ ...p, isActive: p.id === planId })),
                        profile: { ...state.profile, activePlanId: planId },
                      })
                    }
                    onDeleteWorkout={(id) => {
                      setState({ ...state, workouts: state.workouts.filter((w) => w.id !== id) });
                      if (user && !isDemo) void removeUserDoc(user.uid, "workouts", id).catch(() => undefined);
                    }}
                    onAnalyzeWorkout={handleAnalyzeWorkout}
                    analyzingWorkoutId={analyzingWorkoutId}
                    onGenerateAiPlan={() => void handleGenerateAiPlan()}
                    generatingAiPlan={generatingAiPlan}
                  />
                )}

                {tab === "fortschritt" && (
                  <ProgressView
                    state={state}
                    onUpdateGoal={(annualWorkoutGoal) => {
                      handleUpdateProfile({ annualWorkoutGoal });
                      showToast("Jahresziel aktualisiert.");
                    }}
                    onUpdateProfile={handleUpdateProfile}
                    onAddMeasurement={handleAddMeasurement}
                    onDeleteMeasurement={(id) => {
                      setState({ ...state, measurements: state.measurements.filter((m) => m.id !== id) });
                      if (user && !isDemo) void removeUserDoc(user.uid, "measurements", id).catch(() => undefined);
                    }}
                  />
                )}

                {tab === "ernaehrung" && (
                  <NutritionView
                    state={state}
                    onAddNutrition={handleAddNutrition}
                    onDeleteNutrition={(id) => {
                      setState({ ...state, nutritionLogs: state.nutritionLogs.filter((n) => n.id !== id) });
                      if (user && !isDemo) void removeUserDoc(user.uid, "nutritionLogs", id).catch(() => undefined);
                    }}
                    onAddHydration={handleAddHydration}
                    onDeleteHydration={(id) => {
                      setState({ ...state, hydrationLogs: state.hydrationLogs.filter((h) => h.id !== id) });
                      if (user && !isDemo) void removeUserDoc(user.uid, "hydrationLogs", id).catch(() => undefined);
                    }}
                    onAddSupplement={handleAddSupplement}
                    onDeleteSupplement={(id) => {
                      setState({ ...state, supplementLogs: state.supplementLogs.filter((s) => s.id !== id) });
                      if (user && !isDemo) void removeUserDoc(user.uid, "supplementLogs", id).catch(() => undefined);
                    }}
                  />
                )}

                {tab === "profil" && (
                  <ProfileView
                    state={state}
                    isDemo={isDemo}
                    isAdmin={!isDemo && isAdminEmail(user?.email)}
                    emailVerified={Boolean(user?.emailVerified)}
                    onSendVerificationEmail={() => void handleSendVerificationEmail()}
                    geminiConfigured={geminiConfigured}
                    onUpdateProfile={handleUpdateProfile}
                    onUpdatePrivacy={handleUpdatePrivacy}
                    onAddChatMessage={(msg: ChatMessage) => {
                      setState((prev) =>
                        prev ? { ...prev, chatMessages: [...prev.chatMessages, msg] } : prev
                      );
                      if (user && !isDemo && state.profile.privacy.saveChatHistory) {
                        void persistChatMessage(user.uid, msg).catch(() => undefined);
                      }
                    }}
                    onConfirmCoachAction={handleConfirmCoachAction}
                    onDismissCoachAction={(msgId) =>
                      setState((prev) =>
                        prev
                          ? {
                              ...prev,
                              chatMessages: prev.chatMessages.map((m) =>
                                m.id === msgId ? { ...m, actionDismissed: true } : m
                              ),
                            }
                          : prev
                      )
                    }
                    onClearChat={() => setState({ ...state, chatMessages: [] })}
                    onAddFriendByCode={(code) => {
                      const rec: FriendRecord = {
                        id: `f-${Date.now().toString(36)}`,
                        displayName: `Anfrage (${code})`,
                        status: "pending_outgoing",
                        sharedFieldsLabel: "Wartet auf Bestätigung",
                      };
                      setState({ ...state, friends: [rec, ...state.friends] });
                      showToast("Einladung vorgemerkt.");
                    }}
                    onUpdateFriendStatus={(id, status) =>
                      setState({
                        ...state,
                        friends: state.friends.map((f) =>
                          f.id === id
                            ? {
                                ...f,
                                status,
                                sharedFieldsLabel: status === "accepted" ? "Verbunden (nur freigegebene Werte)" : f.sharedFieldsLabel,
                              }
                            : f
                        ),
                      })
                    }
                    onRemoveFriend={(id) =>
                      setState({ ...state, friends: state.friends.filter((f) => f.id !== id) })
                    }
                    onCreateGroup={(name, metric) => {
                      const today = getDateKeyInTimezone(new Date(), state.profile.timezone);
                      setState({
                        ...state,
                        groups: [
                          {
                            id: `g-${Date.now().toString(36)}`,
                            name,
                            startDate: today,
                            endDate: today,
                            metric,
                            membersCount: 1,
                          },
                          ...state.groups,
                        ],
                      });
                      showToast(`Challenge „${name}“ erstellt.`);
                    }}
                    onExportData={handleExportData}
                    onOpenWalkthrough={() => setShowWalkthroughEditor(true)}
                    onSignOut={() => void handleSignOut()}
                    onDeleteAccount={() => void handleDeleteAccount()}
                  />
                )}
              </div>
            </main>

            {/* Mobile Floating Frosted Bottom Navigation (5 items, <= 15% cap, 44px+ targets) */}
            <nav
              aria-label="Mobile Navigation"
              className="form-glass-surface pb-safe fixed bottom-0 left-0 right-0 z-40 border-t lg:hidden"
            >
              <div className="grid h-16 grid-cols-5 items-center px-1">
                {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                        active ? "text-[var(--form-accent)]" : "text-[var(--form-ink-secondary)]"
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                      <span className="whitespace-nowrap">{label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Active Workout Sheet */}
            {workoutSheetOpen && state.activeWorkout && (
              <ActiveWorkoutSheet
                workout={state.activeWorkout}
                pastWorkouts={state.workouts}
                streakDays={calculateStreakDays(
                  state.workouts.filter((w) => w.status === "completed").map((w) => w.dateKey),
                  state.restDayKeys,
                  getDateKeyInTimezone(new Date(), state.profile.timezone)
                )}
                unitSystem={state.profile.unitSystem}
                prCelebrationsEnabled={state.profile.prCelebrationsEnabled !== false}
                onTogglePrCelebrations={(enabled) =>
                  handleUpdateProfile({ prCelebrationsEnabled: enabled })
                }
                previousByExercise={previousByExercise}
                onChange={(updated) => {
                  saveOfflineWorkoutDraft(updated);
                  setState((prev) => (prev ? { ...prev, activeWorkout: updated } : prev));
                }}
                onFinish={handleFinishWorkout}
                onDiscard={() => {
                  saveOfflineWorkoutDraft(null);
                  setWorkoutSheetOpen(false);
                  setState((prev) => (prev ? { ...prev, activeWorkout: null } : prev));
                }}
                onMinimize={() => setWorkoutSheetOpen(false)}
              />
            )}

            {/* Quiet Toast Feedback */}
            {toast && (
              <div
                role="status"
                aria-live="polite"
                className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-[var(--form-border)] bg-[var(--form-surface-1)]/95 px-4 py-2 text-xs font-medium shadow-lg backdrop-blur-xl lg:bottom-6"
              >
                {toast}
              </div>
            )}
          </div>
        )}
      </ThemeScope>
    </GlassProvider>
  );
}
