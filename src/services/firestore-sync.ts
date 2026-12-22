import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, handleFirestoreError, isOfflineOrUnavailableError, OperationType } from "@/src/lib/firebase";
import type {
  AppState,
  BodyMeasurement,
  ChatMessage,
  DailyTask,
  HydrationLog,
  NutritionLog,
  SupplementLog,
  TrainingEnvironment,
  TrainingPlan,
  UserProfile,
  WorkoutLog,
} from "@/src/types/fitness";

const OFFLINE_DRAFT_KEY = "form_offline_active_workout_v1";
const DEMO_CACHE_KEY = "form_demo_state_v1";

export function saveOfflineWorkoutDraft(workout: WorkoutLog | null): void {
  try {
    if (!workout) {
      localStorage.removeItem(OFFLINE_DRAFT_KEY);
      return;
    }
    localStorage.setItem(OFFLINE_DRAFT_KEY, JSON.stringify(workout));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineWorkoutDraft(): WorkoutLog | null {
  try {
    const raw = localStorage.getItem(OFFLINE_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as WorkoutLog) : null;
  } catch {
    return null;
  }
}

export function saveDemoCache(state: AppState): void {
  try {
    localStorage.setItem(DEMO_CACHE_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function loadDemoCache(): AppState | null {
  try {
    const raw = localStorage.getItem(DEMO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as AppState) : null;
  } catch {
    return null;
  }
}

export function clearDemoCache(): void {
  try {
    localStorage.removeItem(DEMO_CACHE_KEY);
  } catch {
    // Ignore
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 120) || `id-${Date.now().toString(36)}`;
}

export async function loadUserDataFromFirestore(
  uid: string,
  fallbackState: AppState
): Promise<AppState> {
  const userPath = `users/${uid}`;
  const profileRef = doc(db, "users", uid);
  try {
    let profileSnap;
    try {
      profileSnap = await getDoc(profileRef);
    } catch (firstErr) {
      if (isOfflineOrUnavailableError(firstErr)) {
        await new Promise((r) => setTimeout(r, 1200));
        try {
          profileSnap = await getDoc(profileRef);
        } catch (retryErr) {
          if (isOfflineOrUnavailableError(retryErr)) {
            try {
              profileSnap = await getDocFromCache(profileRef);
            } catch {
              return {
                ...fallbackState,
                activeWorkout: loadOfflineWorkoutDraft(),
              };
            }
          } else {
            throw retryErr;
          }
        }
      } else {
        throw firstErr;
      }
    }
    let profile: UserProfile = fallbackState.profile;

    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: profile.displayName.slice(0, 80),
        unitSystem: profile.unitSystem,
        language: profile.language,
        timezone: profile.timezone.slice(0, 64),
        theme: profile.theme,
        annualWorkoutGoal: Math.max(1, Math.min(730, Math.round(profile.annualWorkoutGoal))),
        proteinGoalGrams: Math.max(0, Math.min(500, Math.round(profile.proteinGoalGrams))),
        hydrationGoalMl: Math.max(0, Math.min(10000, Math.round(profile.hydrationGoalMl))),
        friendCode: profile.friendCode.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 16),
        onboardingComplete: false,
        walkthroughCompleted: false,
        xp: 0,
        streakDays: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const d = profileSnap.data();
      profile = {
        ...profile,
        displayName: String(d.displayName || profile.displayName),
        unitSystem: d.unitSystem === "lb" ? "lb" : "kg",
        language: d.language === "en" ? "en" : "de",
        timezone: String(d.timezone || profile.timezone),
        theme: d.theme === "light" || d.theme === "system" ? d.theme : "dark",
        annualWorkoutGoal: Number(d.annualWorkoutGoal || 120),
        proteinGoalGrams: Number(d.proteinGoalGrams ?? 110),
        hydrationGoalMl: Number(d.hydrationGoalMl ?? 2500),
        friendCode: String(d.friendCode || profile.friendCode),
        onboardingComplete: Boolean(d.onboardingComplete),
        // Explicitly require === true so existing users without the field see the walkthrough
        walkthroughCompleted: d.walkthroughCompleted === true,
        age: typeof d.age === "number" ? d.age : undefined,
        weightKg: typeof d.weightKg === "number" ? d.weightKg : undefined,
        heightCm: typeof d.heightCm === "number" ? d.heightCm : undefined,
        sex:
          d.sex === "female" || d.sex === "male" || d.sex === "diverse" || d.sex === "unspecified"
            ? d.sex
            : undefined,
        fitnessGoal:
          d.fitnessGoal === "muscle_gain" ||
          d.fitnessGoal === "strength" ||
          d.fitnessGoal === "fat_loss_maintain" ||
          d.fitnessGoal === "health_endurance"
            ? d.fitnessGoal
            : undefined,
        experienceLevel:
          d.experienceLevel === "Einsteiger" ||
          d.experienceLevel === "Mittel" ||
          d.experienceLevel === "Fortgeschritten"
            ? d.experienceLevel
            : undefined,
        daysPerWeek: typeof d.daysPerWeek === "number" ? d.daysPerWeek : undefined,
        sessionMinutes: typeof d.sessionMinutes === "number" ? d.sessionMinutes : undefined,
        restrictions: typeof d.restrictions === "string" ? d.restrictions : undefined,
        focusMuscles: Array.isArray(d.focusMuscles) ? d.focusMuscles : undefined,
        xp: Number(d.xp || 0),
        weeklyXp: typeof d.weeklyXp === "number" ? d.weeklyXp : 0,
        weeklyXpKey: typeof d.weeklyXpKey === "string" ? d.weeklyXpKey : undefined,
        league:
          d.league === "bronze" ||
          d.league === "silver" ||
          d.league === "gold" ||
          d.league === "platinum" ||
          d.league === "diamond"
            ? d.league
            : "bronze",
        prCelebrationsEnabled: d.prCelebrationsEnabled !== false,
        takesCreatine: Boolean(d.takesCreatine),
        customProteinPerKg: typeof d.customProteinPerKg === "number" ? d.customProteinPerKg : undefined,
        sharePublicLeaderboard: d.sharePublicLeaderboard !== false,
        streakDays: Number(d.streakDays || 0),
      };
    }

    const scoped = (sub: string, cap = 120) =>
      query(collection(db, "users", uid, sub), where("uid", "==", uid), limit(cap));

    const [envSnap, planSnap, workoutSnap, nutrSnap, hydrSnap, suppSnap, measSnap, taskSnap, chatSnap] =
      await Promise.all([
        getDocs(scoped("trainingEnvironments", 30)),
        getDocs(scoped("plans", 30)),
        getDocs(scoped("workouts", 200)),
        getDocs(scoped("nutritionLogs", 120)),
        getDocs(scoped("hydrationLogs", 120)),
        getDocs(scoped("supplementLogs", 100)),
        getDocs(scoped("measurements", 100)),
        getDocs(scoped("dailyTasks", 80)),
        getDocs(scoped("chatMessages", 60)),
      ]);

    const environments: TrainingEnvironment[] = envSnap.empty
      ? fallbackState.environments
      : envSnap.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<TrainingEnvironment, "id">),
          id: docSnap.id,
        }));

    const plans: TrainingPlan[] = planSnap.docs.map((docSnap) => ({
      ...(docSnap.data() as Omit<TrainingPlan, "id">),
      id: docSnap.id,
    }));

    const workouts: WorkoutLog[] = workoutSnap.docs
      .map((docSnap) => ({
        ...(docSnap.data() as Omit<WorkoutLog, "id">),
        id: docSnap.id,
        createdAt:
          typeof docSnap.data().createdAt?.toDate === "function"
            ? docSnap.data().createdAt.toDate().toISOString()
            : String(docSnap.data().createdAt || new Date().toISOString()),
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    const nutritionLogs: NutritionLog[] = nutrSnap.docs.map((docSnap) => ({
      ...(docSnap.data() as Omit<NutritionLog, "id">),
      id: docSnap.id,
    }));

    const hydrationLogs: HydrationLog[] = hydrSnap.docs.map((docSnap) => ({
      ...(docSnap.data() as Omit<HydrationLog, "id">),
      id: docSnap.id,
    }));

    const supplementLogs: SupplementLog[] = suppSnap.docs.map((docSnap) => ({
      ...(docSnap.data() as Omit<SupplementLog, "id">),
      id: docSnap.id,
    }));

    const measurements: BodyMeasurement[] = measSnap.docs
      .map((docSnap) => ({
        ...(docSnap.data() as Omit<BodyMeasurement, "id">),
        id: docSnap.id,
      }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));

    const dailyTasks: DailyTask[] = taskSnap.empty
      ? fallbackState.dailyTasks
      : taskSnap.docs.map((docSnap) => ({
          ...(docSnap.data() as Omit<DailyTask, "id">),
          id: docSnap.id,
        }));

    const chatMessages: ChatMessage[] = chatSnap.docs
      .map((docSnap) => ({
        id: docSnap.id,
        role: docSnap.data().role === "assistant" ? ("assistant" as const) : ("user" as const),
        text: String(docSnap.data().text || ""),
        createdAt:
          typeof docSnap.data().createdAt?.toDate === "function"
            ? docSnap.data().createdAt.toDate().toISOString()
            : new Date().toISOString(),
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const activePlan = plans.find((p) => p.isActive) || plans[0];

    return {
      ...fallbackState,
      profile: {
        ...profile,
        activeEnvironmentId: environments[0]?.id || profile.activeEnvironmentId,
        activePlanId: activePlan?.id || "",
      },
      environments,
      plans,
      workouts,
      activeWorkout: loadOfflineWorkoutDraft(),
      nutritionLogs,
      hydrationLogs,
      supplementLogs,
      measurements,
      dailyTasks,
      chatMessages,
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return {
        ...fallbackState,
        activeWorkout: loadOfflineWorkoutDraft(),
      };
    }
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function persistProfilePatch(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | "displayName"
      | "unitSystem"
      | "language"
      | "timezone"
      | "theme"
      | "annualWorkoutGoal"
      | "proteinGoalGrams"
      | "hydrationGoalMl"
      | "onboardingComplete"
      | "walkthroughCompleted"
      | "age"
      | "weightKg"
      | "heightCm"
      | "sex"
      | "fitnessGoal"
      | "experienceLevel"
      | "daysPerWeek"
      | "sessionMinutes"
      | "restrictions"
      | "focusMuscles"
      | "xp"
      | "weeklyXp"
      | "weeklyXpKey"
      | "league"
      | "prCelebrationsEnabled"
      | "takesCreatine"
      | "customProteinPerKg"
      | "sharePublicLeaderboard"
      | "streakDays"
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) {
      cleaned[k] = v;
    }
  }
  if (Object.keys(cleaned).length === 0) return;
  try {
    await updateDoc(doc(db, "users", uid), {
      ...cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistEnvironment(uid: string, env: TrainingEnvironment): Promise<void> {
  const id = sanitizeId(env.id);
  const path = `users/${uid}/trainingEnvironments/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "trainingEnvironments", id), {
      uid,
      name: env.name.slice(0, 80),
      preset: env.preset,
      equipment: env.equipment.slice(0, 40),
      durationMinutes: Math.max(10, Math.min(240, Math.round(env.durationMinutes))),
      daysPerWeek: Math.max(1, Math.min(7, Math.round(env.daysPerWeek))),
      goal: (env.goal || "Gesundheit").slice(0, 64),
      notes: (env.notes || "").slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistPlan(uid: string, plan: TrainingPlan): Promise<void> {
  const id = sanitizeId(plan.id);
  const path = `users/${uid}/plans/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "plans", id), {
      uid,
      name: plan.name.slice(0, 100),
      environmentId: sanitizeId(plan.environmentId),
      goal: plan.goal.slice(0, 64),
      rationale: plan.rationale.slice(0, 1000),
      days: plan.days.slice(0, 14),
      isActive: plan.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistWorkout(uid: string, workout: WorkoutLog): Promise<void> {
  const id = sanitizeId(workout.id);
  const path = `users/${uid}/workouts/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "workouts", id), {
      uid,
      title: workout.title.slice(0, 100),
      dateKey: workout.dateKey,
      ...(workout.environmentId ? { environmentId: sanitizeId(workout.environmentId) } : {}),
      durationSeconds: Math.max(0, Math.min(43200, Math.round(workout.durationSeconds))),
      totalSets: Math.max(0, Math.min(300, Math.round(workout.totalSets))),
      totalVolumeKg: Math.max(0, Math.min(500000, workout.totalVolumeKg)),
      exercises: workout.exercises.slice(0, 40),
      ...(workout.rpe ? { rpe: workout.rpe } : {}),
      status: workout.status,
      ...(workout.notes ? { notes: workout.notes.slice(0, 1000) } : {}),
      ...(workout.aiAnalysis ? { aiAnalysis: workout.aiAnalysis.slice(0, 3000) } : {}),
      ...(typeof workout.prCount === "number" ? { prCount: Math.max(0, Math.min(20, Math.round(workout.prCount))) } : {}),
      ...(typeof workout.xpEarned === "number" ? { xpEarned: Math.max(0, Math.min(250, Math.round(workout.xpEarned))) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeUserDoc(uid: string, sub: string, id: string): Promise<void> {
  const cleanId = sanitizeId(id);
  const path = `users/${uid}/${sub}/${cleanId}`;
  try {
    await deleteDoc(doc(db, "users", uid, sub, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistNutrition(uid: string, entry: NutritionLog): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${uid}/nutritionLogs/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "nutritionLogs", id), {
      uid,
      dateKey: entry.dateKey,
      time: entry.time.slice(0, 10),
      name: entry.name.slice(0, 120),
      proteinGrams: Math.max(0, Math.min(400, entry.proteinGrams)),
      ...(typeof entry.calories === "number" ? { calories: Math.max(0, Math.min(10000, entry.calories)) } : {}),
      isEstimate: entry.isEstimate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistHydration(uid: string, entry: HydrationLog): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${uid}/hydrationLogs/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "hydrationLogs", id), {
      uid,
      dateKey: entry.dateKey,
      time: entry.time.slice(0, 10),
      label: entry.label.slice(0, 80),
      amountMl: Math.max(1, Math.min(10000, Math.round(entry.amountMl))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistSupplement(uid: string, entry: SupplementLog): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${uid}/supplementLogs/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "supplementLogs", id), {
      uid,
      dateKey: entry.dateKey,
      time: entry.time.slice(0, 10),
      product: entry.product.slice(0, 80),
      amount: entry.amount.slice(0, 40),
      ...(entry.note ? { note: entry.note.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistMeasurement(uid: string, entry: BodyMeasurement): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${uid}/measurements/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "measurements", id), {
      uid,
      dateKey: entry.dateKey,
      ...(typeof entry.weightKg === "number" ? { weightKg: entry.weightKg } : {}),
      ...(entry.note ? { note: entry.note.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function persistChatMessage(uid: string, message: ChatMessage): Promise<void> {
  const id = sanitizeId(message.id);
  const path = `users/${uid}/chatMessages/${id}`;
  try {
    await setDoc(doc(db, "users", uid, "chatMessages", id), {
      uid,
      role: message.role,
      text: message.text.slice(0, 4000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
