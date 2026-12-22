import { useMemo, useState } from "react";
import { Button, SegmentedControl } from "@lenso/ui";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  HeartPulse,
  Home,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import type {
  BiologicalSex,
  Difficulty,
  EnvironmentPreset,
  EquipmentId,
  FitnessGoalKey,
  MuscleGroup,
  TrainingEnvironment,
  TrainingPlan,
  UnitSystem,
  UserProfile,
} from "@/src/types/fitness";
import {
  calculateOnboardingTargets,
  FITNESS_GOAL_LABELS,
  generateWeeklyPlan,
  sanitizeGeneratedPlan,
} from "@/src/lib/fitness-math";
import { getCatalogExercises } from "@/src/lib/exercise-catalog";

interface OnboardingWalkthroughProps {
  profile: UserProfile;
  environments: TrainingEnvironment[];
  /** True on initial login/signup when walkthroughCompleted is false — hides skip/close. */
  isMandatory: boolean;
  geminiConfigured: boolean | null;
  onCancel?: () => void;
  onComplete: (result: {
    profilePatch: Partial<UserProfile>;
    environment: TrainingEnvironment;
    plan: TrainingPlan;
    initialWeightKg?: number;
  }) => void;
}

const TOTAL_STEPS = 5;

const GOAL_OPTIONS: Array<{
  key: FitnessGoalKey;
  title: string;
  desc: string;
}> = [
  {
    key: "muscle_gain",
    title: "Muskelaufbau",
    desc: "Gezielter Muskelreiz mit moderater bis höherer Wiederholungszahl.",
  },
  {
    key: "strength",
    title: "Kraftaufbau",
    desc: "Schwerpunkt auf Grundübungen, Technik und planbarer Steigerung.",
  },
  {
    key: "fat_loss_maintain",
    title: "Fettabbau & Erhalt",
    desc: "Muskelerhaltendes Training mit realistischer Alltagsbelastung.",
  },
  {
    key: "health_endurance",
    title: "Gesundheit & Ausdauer",
    desc: "Beweglichkeit, Energie im Alltag und gelenkschonende Routine.",
  },
];

const ENV_PRESETS: Array<{
  preset: EnvironmentPreset;
  name: string;
  desc: string;
  equipment: EquipmentId[];
  icon: typeof Home;
}> = [
  {
    preset: "home_bodyweight",
    name: "Zuhause (Körpergewicht)",
    desc: "Matte, Stuhl & eigener Körper – ohne Geräte.",
    equipment: ["bodyweight", "floor_mat", "chair_sturdy", "table_sturdy"],
    icon: Home,
  },
  {
    preset: "home_weights",
    name: "Zuhause (Hanteln/Bänder)",
    desc: "Kurzhanteln, Widerstandsbänder & Bank/Matte.",
    equipment: ["bodyweight", "floor_mat", "dumbbells", "resistance_bands", "bench"],
    icon: Dumbbell,
  },
  {
    preset: "gym",
    name: "Fitnessstudio",
    desc: "Freie Gewichte, Kabelzug, Maschinen & Klimmzugstange.",
    equipment: [
      "bodyweight",
      "floor_mat",
      "dumbbells",
      "barbell",
      "bench",
      "pullup_bar",
      "resistance_bands",
      "cables",
      "machines",
      "kettlebell",
    ],
    icon: Target,
  },
];

const MUSCLE_OPTIONS: MuscleGroup[] = [
  "Brust",
  "Rücken",
  "Beine",
  "Schultern",
  "Arme",
  "Core",
  "Mobilität",
];

const TIME_OPTIONS = [25, 40, 55, 75, 90];

export function OnboardingWalkthrough({
  profile,
  environments,
  isMandatory,
  geminiConfigured,
  onCancel,
  onComplete,
}: OnboardingWalkthroughProps) {
  const activeEnv =
    environments.find((e) => e.id === profile.activeEnvironmentId) || environments[0];

  const [step, setStep] = useState(1);
  const [unit, setUnit] = useState<UnitSystem>(profile.unitSystem || "kg");
  const [ageInput, setAgeInput] = useState(profile.age ? String(profile.age) : "");
  const [weightInput, setWeightInput] = useState(() => {
    if (!profile.weightKg) return "";
    return profile.unitSystem === "lb"
      ? String(Math.round(profile.weightKg * 2.20462 * 10) / 10)
      : String(profile.weightKg);
  });
  const [heightInput, setHeightInput] = useState(profile.heightCm ? String(profile.heightCm) : "");
  const [sex, setSex] = useState<BiologicalSex>(profile.sex || "unspecified");

  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoalKey>(
    profile.fitnessGoal || "muscle_gain"
  );
  const [experienceLevel, setExperienceLevel] = useState<Difficulty>(
    profile.experienceLevel || "Einsteiger"
  );
  const [daysPerWeek, setDaysPerWeek] = useState<number>(profile.daysPerWeek || 3);

  const [selectedPreset, setSelectedPreset] = useState<EnvironmentPreset>(
    activeEnv?.preset === "home_weights" || activeEnv?.preset === "gym"
      ? activeEnv.preset
      : "home_bodyweight"
  );
  const [sessionMinutes, setSessionMinutes] = useState<number>(
    profile.sessionMinutes || activeEnv?.durationMinutes || 45
  );

  const [focusMuscles, setFocusMuscles] = useState<MuscleGroup[]>(profile.focusMuscles || []);
  const [restrictions, setRestrictions] = useState<string>(profile.restrictions || "");

  const [generating, setGenerating] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Parsed metric values
  const parsedAge = useMemo(() => {
    const n = Number(ageInput.replace(",", "."));
    return Number.isFinite(n) && n >= 12 && n <= 120 ? Math.round(n) : undefined;
  }, [ageInput]);

  const parsedWeightKg = useMemo(() => {
    const raw = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(raw) || raw <= 0) return undefined;
    const kg = unit === "lb" ? raw / 2.20462 : raw;
    if (kg < 25 || kg > 350) return undefined;
    return Math.round(kg * 10) / 10;
  }, [weightInput, unit]);

  const parsedHeightCm = useMemo(() => {
    const raw = Number(heightInput.replace(",", "."));
    return Number.isFinite(raw) && raw >= 100 && raw <= 250
      ? Math.round(raw * 10) / 10
      : undefined;
  }, [heightInput]);

  const targets = useMemo(
    () =>
      calculateOnboardingTargets({
        age: parsedAge,
        weightKg: parsedWeightKg,
        heightCm: parsedHeightCm,
        sex,
        fitnessGoal,
        daysPerWeek,
      }),
    [parsedAge, parsedWeightKg, parsedHeightCm, sex, fitnessGoal, daysPerWeek]
  );

  const chosenPresetDef =
    ENV_PRESETS.find((p) => p.preset === selectedPreset) || ENV_PRESETS[0];

  const handleUnitChange = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    const current = Number(weightInput.replace(",", "."));
    if (Number.isFinite(current) && current > 0) {
      const converted =
        nextUnit === "lb" ? current * 2.20462 : current / 2.20462;
      setWeightInput(String(Math.round(converted * 10) / 10));
    }
    setUnit(nextUnit);
  };

  const toggleMuscle = (m: MuscleGroup) => {
    setFocusMuscles((prev) =>
      prev.includes(m) ? prev.filter((item) => item !== m) : [...prev, m]
    );
  };

  const handleNext = () => {
    setValidationError(null);
    if (step === 1) {
      if (!parsedAge) {
        setValidationError("Bitte gib dein Alter (12–120 Jahre) an.");
        return;
      }
      if (!parsedWeightKg) {
        setValidationError(
          unit === "lb"
            ? "Bitte gib ein gültiges Gewicht (55–770 lb) an."
            : "Bitte gib ein gültiges Gewicht (25–350 kg) an."
        );
        return;
      }
      if (!parsedHeightCm) {
        setValidationError("Bitte gib deine Körpergröße (100–250 cm) an.");
        return;
      }
    }
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  };

  const buildEnvironment = (): TrainingEnvironment => {
    const existing = environments.find((e) => e.preset === selectedPreset);
    if (existing) {
      return {
        ...existing,
        durationMinutes: sessionMinutes,
        daysPerWeek,
        goal: FITNESS_GOAL_LABELS[fitnessGoal],
        preferredMuscles: focusMuscles.length > 0 ? focusMuscles : undefined,
        notes: restrictions.trim() || existing.notes,
      };
    }
    return {
      id: `env-${selectedPreset}-${Date.now().toString(36)}`,
      name: chosenPresetDef.name,
      preset: selectedPreset,
      equipment: chosenPresetDef.equipment,
      durationMinutes: sessionMinutes,
      daysPerWeek,
      goal: FITNESS_GOAL_LABELS[fitnessGoal],
      preferredMuscles: focusMuscles.length > 0 ? focusMuscles : undefined,
      notes: restrictions.trim() || undefined,
    };
  };

  const finalizeWithPlan = (plan: TrainingPlan, env: TrainingEnvironment) => {
    onComplete({
      profilePatch: {
        unitSystem: unit,
        age: parsedAge,
        weightKg: parsedWeightKg,
        heightCm: parsedHeightCm,
        sex,
        fitnessGoal,
        experienceLevel,
        daysPerWeek,
        sessionMinutes,
        restrictions: restrictions.trim() || undefined,
        focusMuscles: focusMuscles.length > 0 ? focusMuscles : undefined,
        proteinGoalGrams: targets.proteinGoalGrams,
        hydrationGoalMl: targets.hydrationGoalMl,
        annualWorkoutGoal: targets.annualWorkoutGoal,
        activeEnvironmentId: env.id,
        activePlanId: plan.id,
        onboardingComplete: true,
        walkthroughCompleted: true,
      },
      environment: env,
      plan,
      initialWeightKg: parsedWeightKg,
    });
  };

  const handleFinish = async (useAi: boolean) => {
    setGenerating(true);
    setStatusError(null);
    const env = buildEnvironment();
    const goalLabel = FITNESS_GOAL_LABELS[fitnessGoal];
    const catalog = getCatalogExercises();

    const buildFallbackPlan = () =>
      generateWeeklyPlan(
        {
          name: `${goalLabel} · ${chosenPresetDef.name}`,
          environment: env,
          goal: goalLabel,
          experience: experienceLevel,
          daysPerWeek,
        },
        catalog
      );

    if (!useAi || geminiConfigured === false) {
      finalizeWithPlan(buildFallbackPlan(), env);
      setGenerating(false);
      return;
    }

    try {
      const resp = await fetch("/api/gemini/generate-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          environmentName: env.name,
          equipment: env.equipment,
          profile: {
            age: parsedAge,
            weightKg: parsedWeightKg,
            heightCm: parsedHeightCm,
            sex,
            goalLabel,
            experienceLevel,
            daysPerWeek,
            sessionMinutes,
            restrictions: restrictions.trim(),
            focusMuscles,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.plan) {
        setStatusError(
          "Die KI war gerade nicht erreichbar – wir haben deinen passenden Startplan direkt lokal erstellt."
        );
        finalizeWithPlan(buildFallbackPlan(), env);
        return;
      }

      const sanitized = sanitizeGeneratedPlan(data.plan, catalog, env, {
        goalLabel,
        experience: experienceLevel,
        daysPerWeek,
      });

      if (!sanitized) {
        finalizeWithPlan(buildFallbackPlan(), env);
        return;
      }

      finalizeWithPlan(sanitized, env);
    } catch {
      finalizeWithPlan(buildFallbackPlan(), env);
    } finally {
      setGenerating(false);
    }
  };

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);

  return (
    <div className="min-h-[100dvh] bg-[var(--form-surface-0)] text-[var(--form-ink-primary)] flex flex-col">
      {/* Top Bar */}
      <header className="mx-auto w-full max-w-2xl px-4 pt-6 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-lg font-semibold tracking-tight">FORM</span>
            <span className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
              Schritt {step} von {TOTAL_STEPS}
            </span>
          </div>
          {!isMandatory && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Schließen"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--form-ink-secondary)] hover:bg-[var(--form-surface-2)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div
          className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--form-surface-2)]"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={TOTAL_STEPS}
          aria-label="Einrichtungsfortschritt"
        >
          <div
            className="h-full rounded-full bg-[var(--form-accent)] transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </header>

      {/* Main Step Card */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6 sm:px-6">
        <div className="rounded-[28px] border border-[var(--form-border)] bg-[var(--form-surface-1)] p-6 sm:p-8 shadow-sm">
          {/* STEP 1: BASISDATEN */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  Lass uns dein Training auf dich abstimmen
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--form-ink-secondary)]">
                  Mit diesen Angaben berechnet FORM realistische Orientierungswerte für deinen Trainingsplan, Protein und Hydration. Deine Daten bleiben privat.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[var(--form-ink-secondary)]">
                  Gewichtseinheit
                </span>
                <div className="w-44">
                  <SegmentedControl
                    aria-label="Gewichtseinheit"
                    value={unit}
                    onValueChange={(v) => handleUnitChange(v as UnitSystem)}
                    items={[
                      { value: "kg", label: "kg" },
                      { value: "lb", label: "lb" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="wt-age" className="mb-1.5 block text-xs font-medium text-[var(--form-ink-secondary)]">
                    Alter (Jahre)
                  </label>
                  <input
                    id="wt-age"
                    type="number"
                    inputMode="numeric"
                    min={12}
                    max={120}
                    placeholder="z. B. 24"
                    value={ageInput}
                    onChange={(e) => {
                      setAgeInput(e.target.value);
                      setValidationError(null);
                    }}
                    className="h-12 w-full rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] px-3.5 text-base tabular-nums outline-none focus:ring-2 focus:ring-[var(--form-accent)]"
                  />
                </div>
                <div>
                  <label htmlFor="wt-weight" className="mb-1.5 block text-xs font-medium text-[var(--form-ink-secondary)]">
                    Gewicht ({unit})
                  </label>
                  <input
                    id="wt-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    placeholder={unit === "lb" ? "z. B. 165" : "z. B. 75"}
                    value={weightInput}
                    onChange={(e) => {
                      setWeightInput(e.target.value);
                      setValidationError(null);
                    }}
                    className="h-12 w-full rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] px-3.5 text-base tabular-nums outline-none focus:ring-2 focus:ring-[var(--form-accent)]"
                  />
                </div>
                <div>
                  <label htmlFor="wt-height" className="mb-1.5 block text-xs font-medium text-[var(--form-ink-secondary)]">
                    Größe (cm)
                  </label>
                  <input
                    id="wt-height"
                    type="number"
                    inputMode="numeric"
                    min={100}
                    max={250}
                    placeholder="z. B. 180"
                    value={heightInput}
                    onChange={(e) => {
                      setHeightInput(e.target.value);
                      setValidationError(null);
                    }}
                    className="h-12 w-full rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] px-3.5 text-base tabular-nums outline-none focus:ring-2 focus:ring-[var(--form-accent)]"
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-[var(--form-ink-secondary)]">
                  Geschlecht (optional, nur für Energie-Schätzung)
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      { key: "male", label: "Männlich" },
                      { key: "female", label: "Weiblich" },
                      { key: "diverse", label: "Divers" },
                      { key: "unspecified", label: "Keine Angabe" },
                    ] as Array<{ key: BiologicalSex; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSex(opt.key)}
                      className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                        sex === opt.key
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)]/12 text-[var(--form-ink-primary)]"
                          : "border-[var(--form-border)] bg-[var(--form-surface-2)] text-[var(--form-ink-secondary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: ZIEL & ERFAHRUNG */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Was ist dein Hauptziel?
                </h1>
                <p className="mt-1.5 text-sm text-[var(--form-ink-secondary)]">
                  So wählt die KI passende Wiederholungsbereiche, Pausen und dein wöchentliches Trainingsvolumen.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GOAL_OPTIONS.map((g) => {
                  const selected = fitnessGoal === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setFitnessGoal(g.key)}
                      className={`flex min-h-[76px] flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
                        selected
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)]/12"
                          : "border-[var(--form-border)] bg-[var(--form-surface-2)] hover:bg-[var(--form-surface-2)]/80"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--form-ink-primary)]">
                          {g.title}
                        </span>
                        {selected && <Check className="h-4 w-4 text-[var(--form-accent)]" aria-hidden="true" />}
                      </div>
                      <span className="mt-1 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                        {g.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-[var(--form-ink-secondary)]">
                  Trainingserfahrung
                </div>
                <SegmentedControl
                  aria-label="Trainingserfahrung"
                  value={experienceLevel}
                  onValueChange={(v) => setExperienceLevel(v as Difficulty)}
                  items={[
                    { value: "Einsteiger", label: "Einsteiger" },
                    { value: "Mittel", label: "Mittel" },
                    { value: "Fortgeschritten", label: "Fortgeschritten" },
                  ]}
                />
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-[var(--form-ink-secondary)]">
                  Geplante Trainingstage pro Woche
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDaysPerWeek(d)}
                      aria-label={`${d} Tage pro Woche`}
                      className={`flex h-12 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums transition-colors ${
                        daysPerWeek === d
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)] text-white"
                          : "border-[var(--form-border)] bg-[var(--form-surface-2)] text-[var(--form-ink-primary)]"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: UMGEBUNG & ZEITBUDGET */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Wo und wie lange trainierst du?
                </h1>
                <p className="mt-1.5 text-sm text-[var(--form-ink-secondary)]">
                  Dein Trainingsplan nutzt nur Übungen, die wirklich zu deiner Ausrüstung und Zeit passen.
                </p>
              </div>

              <div className="space-y-3">
                {ENV_PRESETS.map((env) => {
                  const Icon = env.icon;
                  const selected = selectedPreset === env.preset;
                  return (
                    <button
                      key={env.preset}
                      type="button"
                      onClick={() => setSelectedPreset(env.preset)}
                      className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-colors ${
                        selected
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)]/12"
                          : "border-[var(--form-border)] bg-[var(--form-surface-2)]"
                      }`}
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--form-surface-1)] text-[var(--form-accent)]">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{env.name}</div>
                        <div className="mt-0.5 text-xs text-[var(--form-ink-secondary)]">
                          {env.desc}
                        </div>
                      </div>
                      {selected && <Check className="h-5 w-5 shrink-0 text-[var(--form-accent)]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-[var(--form-ink-secondary)]">
                  Zeit pro Einheit (Minuten)
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {TIME_OPTIONS.map((min) => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setSessionMinutes(min)}
                      className={`min-h-[46px] rounded-xl border text-xs sm:text-sm font-semibold tabular-nums transition-colors ${
                        sessionMinutes === min
                          ? "border-[var(--form-accent)] bg-[var(--form-accent)] text-white"
                          : "border-[var(--form-border)] bg-[var(--form-surface-2)] text-[var(--form-ink-primary)]"
                      }`}
                    >
                      {min} Min.
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: FOKUS & RÜCKSICHTNAHME */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Fokus & Rücksichtnahme
                </h1>
                <p className="mt-1.5 text-sm text-[var(--form-ink-secondary)]">
                  Optional: Wähle Muskelgruppen mit extra Schwerpunkt oder teile mit, worauf wir Rücksicht nehmen sollen.
                </p>
              </div>

              <div>
                <div className="mb-2 text-xs font-medium text-[var(--form-ink-secondary)]">
                  Fokus-Muskelgruppen (optional)
                </div>
                <div className="flex flex-wrap gap-2">
                  {MUSCLE_OPTIONS.map((muscle) => {
                    const active = focusMuscles.includes(muscle);
                    return (
                      <button
                        key={muscle}
                        type="button"
                        onClick={() => toggleMuscle(muscle)}
                        className={`min-h-[42px] rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                          active
                            ? "border-[var(--form-accent)] bg-[var(--form-accent)]/14 text-[var(--form-ink-primary)]"
                            : "border-[var(--form-border)] bg-[var(--form-surface-2)] text-[var(--form-ink-secondary)]"
                        }`}
                      >
                        {muscle}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="wt-restrictions" className="mb-1.5 block text-xs font-medium text-[var(--form-ink-secondary)]">
                  Einschränkungen oder Verletzungen (optional)
                </label>
                <textarea
                  id="wt-restrictions"
                  rows={3}
                  maxLength={400}
                  value={restrictions}
                  onChange={(e) => setRestrictions(e.target.value)}
                  placeholder="z. B. empfindliches linkes Knie, keine Überkopf-Übungen…"
                  className="w-full rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] p-3.5 text-sm leading-relaxed outline-none focus:ring-2 focus:ring-[var(--form-accent)]"
                />
                <p className="mt-2 flex items-start gap-2 text-xs text-[var(--form-ink-tertiary)]">
                  <HeartPulse className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Hinweis: Diese Angaben dienen nur der Übungsauswahl und ersetzen keine ärztliche oder physiotherapeutische Diagnose.
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* STEP 5: KI-ZUSAMMENFASSUNG & PLANSTART */}
          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Alles bereit für deinen Start
                </h1>
                <p className="mt-1.5 text-sm text-[var(--form-ink-secondary)]">
                  {targets.rationale}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)] p-4">
                  <div className="text-xs text-[var(--form-ink-tertiary)]">Proteinziel</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {targets.proteinGoalGrams} g
                  </div>
                  <div className="text-[11px] text-[var(--form-ink-tertiary)]">pro Tag</div>
                </div>
                <div className="rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)] p-4">
                  <div className="text-xs text-[var(--form-ink-tertiary)]">Trinkziel</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {(targets.hydrationGoalMl / 1000).toLocaleString("de-DE", {
                      maximumFractionDigits: 1,
                    })}{" "}
                    L
                  </div>
                  <div className="text-[11px] text-[var(--form-ink-tertiary)]">pro Tag</div>
                </div>
                <div className="col-span-2 rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)] p-4 sm:col-span-1">
                  <div className="text-xs text-[var(--form-ink-tertiary)]">
                    {targets.maintenanceKcal ? "Erhaltungsbedarf*" : "Jahresziel"}
                  </div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">
                    {targets.maintenanceKcal
                      ? `${targets.maintenanceKcal} kcal`
                      : `${targets.annualWorkoutGoal}`}
                  </div>
                  <div className="text-[11px] text-[var(--form-ink-tertiary)]">
                    {targets.maintenanceKcal ? "grobe Schätzung" : "Einheiten / Jahr"}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--form-border)] bg-[var(--form-surface-2)]/60 p-4 text-xs leading-relaxed text-[var(--form-ink-secondary)] space-y-1">
                <div>
                  <strong className="text-[var(--form-ink-primary)]">Profil:</strong>{" "}
                  {parsedAge ?? "–"} Jahre · {parsedWeightKg ?? "–"} kg · {parsedHeightCm ?? "–"} cm
                </div>
                <div>
                  <strong className="text-[var(--form-ink-primary)]">Training:</strong>{" "}
                  {FITNESS_GOAL_LABELS[fitnessGoal]} · {experienceLevel} · {daysPerWeek}×/Woche · {sessionMinutes} Min.
                </div>
                <div>
                  <strong className="text-[var(--form-ink-primary)]">Ort:</strong>{" "}
                  {chosenPresetDef.name}
                  {focusMuscles.length > 0 ? ` · Fokus: ${focusMuscles.join(", ")}` : ""}
                </div>
                {restrictions.trim() && (
                  <div>
                    <strong className="text-[var(--form-ink-primary)]">Rücksicht:</strong>{" "}
                    {restrictions.trim()}
                  </div>
                )}
              </div>

              <p className="flex items-start gap-2 text-xs text-[var(--form-ink-tertiary)]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--form-accent)]" aria-hidden="true" />
                <span>
                  Du kannst alle Werte jederzeit unter <strong>Profil → Konto → Walkthrough anpassen</strong> ändern. Alle Schätzwerte sind unverbindliche Orientierungen.
                </span>
              </p>

              {statusError && (
                <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                  {statusError}
                </div>
              )}
            </div>
          )}

          {validationError && (
            <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              {validationError}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {step > 1 ? (
              <Button
                variant="bordered"
                onClick={() => {
                  setValidationError(null);
                  setStep((s) => Math.max(1, s - 1));
                }}
                disabled={generating}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Zurück
              </Button>
            ) : (
              <div />
            )}

            {step < TOTAL_STEPS ? (
              <Button variant="prominent" onClick={handleNext}>
                Weiter
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="bordered"
                  onClick={() => void handleFinish(false)}
                  disabled={generating}
                >
                  Standardplan starten
                </Button>
                <Button
                  variant="prominent"
                  isLoading={generating}
                  onClick={() => void handleFinish(true)}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  Plan mit KI erstellen
                </Button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
