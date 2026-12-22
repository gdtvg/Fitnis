import crypto from "crypto";
import dotenv from "dotenv";
import express, { type Request, type Response, type NextFunction } from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  getCatalogPromptDigest,
  queryExercisesForRAG,
} from "./src/lib/exercise-catalog.ts";
import { getRankingForSubMuscleAndEnv, TRAINING_SCIENCE_RULES } from "./src/lib/hypertrophy-engine.ts";
import { SUB_MUSCLE_BY_ID } from "./src/data/muscle-groups.ts";
import { SCIENTIFIC_STUDIES } from "./src/data/scientific-studies.ts";
import { isAdminEmail } from "./src/lib/auth-role.ts";
import { generateScheduledLeaderboardBots, getIsoWeekKey } from "./src/lib/science-and-xp.ts";
import type {
  EquipmentId,
  HypertrophyEnvironmentId,
  MuscleGroup,
  SubMuscleGroupId,
} from "./src/types/fitness.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

app.use(express.json({ limit: "8mb" }));

// Shared server-side Gemini clients (never exposed to browser)
const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
const hasGeminiKey = Boolean(apiKey) && apiKey !== "MY_GEMINI_API_KEY";

const ai = hasGeminiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    })
  : null;

const audioAi = hasGeminiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    })
  : null;

// Simple in-memory per-IP sliding-window rate limiter for AI routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function aiRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = (req.ip || req.socket.remoteAddress || "anon").slice(0, 64);
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (bucket.count >= 24) {
    res.status(429).json({
      error: "Zu viele Anfragen in kurzer Zeit. Bitte warte einen Moment.",
    });
    return;
  }
  bucket.count += 1;
  next();
}

function getSafeErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|403|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      message: "Der Gemini-API-Schlüssel ist ungültig oder nicht freigegeben. Prüfe ihn unter Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: "Das Gemini-Kontingent ist vorübergehend ausgeschöpft. Bitte versuche es später erneut.",
    };
  }
  return {
    status: 502,
    message: "Die Anfrage an den Gemini-Dienst konnte gerade nicht abgeschlossen werden.",
  };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(ai),
  });
});

const COACH_SYSTEM_INSTRUCTION = `Du bist FORM Coach, ein ruhiger, sachlicher, evidenzbasierter Fitness- und Trainingsassistent auf Deutsch.
Grundregeln:
- Antworte knapp, hilfreich, wertschätzend und alltagstauglich auf Deutsch (meist 2–5 Sätze).
- Keine medizinischen Diagnosen, keine Therapieversprechen, keine erfundenen Studien, Autoren, DOIs oder Prozentzahlen.
- Stelle Supplemente (z. B. Kreatin) niemals als notwendig dar und gib keine automatischen Dosierungsempfehlungen.
- Bei Minderjährigen oder allgemeiner Gesundheit: keine aggressiven Kalorien- oder Gewichtsreduktionsziele.
- Unterscheide Muskelaktivierung (EMG) von tatsächlichem langfristigem Muskelwachstum.
- Erkenne deutsche Alltagsbefehle und schlage bei Bedarf EINE strukturierte Vorschau-Aktion ("suggestedAction") vor, die der Nutzer erst bestätigen muss:
  - Trainingssatz: type="log_workout_set", exerciseName, sets, reps, weightKg (optional), rir (optional)
  - Protein/Mahlzeit: type="log_nutrition", name, proteinGrams, calories (optional), isEstimate=true
  - Wasser/Getränk: type="log_hydration", label, amountMl
  - Plan anpassen: type="adapt_plan", targetPreset ("home_bodyweight"|"home_weights"|"gym")
- Wenn eine wichtige Angabe fehlt (z. B. Übungsname oder Menge), frage nur kurz nach der fehlenden Information und setze suggestedAction auf null.
- Verändere niemals stillschweigend Daten und behaupte nie, etwas bereits gespeichert zu haben.`;

const CHAT_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "Kurze, hilfreiche Antwort auf Deutsch." },
    suggestedAction: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["none", "log_workout_set", "log_nutrition", "log_hydration", "adapt_plan"],
        },
        summary: { type: "string" },
        exerciseName: { type: "string" },
        sets: { type: "number" },
        reps: { type: "number" },
        weightKg: { type: "number" },
        rir: { type: "number" },
        name: { type: "string" },
        proteinGrams: { type: "number" },
        calories: { type: "number" },
        isEstimate: { type: "boolean" },
        label: { type: "string" },
        amountMl: { type: "number" },
        targetPreset: {
          type: "string",
          enum: ["home_bodyweight", "home_weights", "gym"],
        },
      },
      required: ["type"],
    },
  },
  required: ["reply", "suggestedAction"],
};

app.post("/api/gemini/chat", aiRateLimit, async (req, res) => {
  try {
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert. Hinterlege ihn in AI Studio unter Settings > Secrets.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > 2000) {
      res.status(400).json({ error: "Bitte gib eine gültige Nachricht (1–2000 Zeichen) ein." });
      return;
    }

    // Minimal, opt-in context only
    const context = req.body?.context && typeof req.body.context === "object"
      ? {
          activeEnvironment: typeof req.body.context.activeEnvironment === "string"
            ? req.body.context.activeEnvironment.slice(0, 80)
            : undefined,
          unitSystem: req.body.context.unitSystem === "lb" ? "lb" : "kg",
          recentSummary: typeof req.body.context.recentSummary === "string"
            ? req.body.context.recentSummary.slice(0, 600)
            : undefined,
        }
      : undefined;

    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-6)
          .filter(
            (m: unknown): m is { role: string; text: string } =>
              Boolean(m && typeof m === "object" && "role" in m && "text" in m && typeof (m as { text: unknown }).text === "string")
          )
          .map((m: { role: string; text: string }) => `${m.role === "assistant" ? "Coach" : "Nutzer"}: ${m.text.slice(0, 400)}`)
          .join("\n")
      : "";

    const promptParts = [
      context?.activeEnvironment ? `Aktive Trainingsumgebung: ${context.activeEnvironment}` : "",
      context?.unitSystem ? `Einheitensystem: ${context.unitSystem}` : "",
      context?.recentSummary ? `Relevanter Trainingskontext: ${context.recentSummary}` : "",
      history ? `Letzte Nachrichten:\n${history}` : "",
      `Aktuelle Nutzernachricht: ${message}`,
    ].filter(Boolean);

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: promptParts.join("\n\n"),
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: CHAT_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || "";
    let parsed: { reply?: string; suggestedAction?: Record<string, unknown> } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText || "Ich habe deine Nachricht erhalten, konnte die Antwort aber nicht sauber formatieren.", suggestedAction: { type: "none" } };
    }

    const action = parsed.suggestedAction && parsed.suggestedAction.type !== "none"
      ? parsed.suggestedAction
      : null;

    res.json({
      reply: typeof parsed.reply === "string" && parsed.reply.trim()
        ? parsed.reply.trim()
        : "Wie kann ich dir konkret bei deinem Training helfen?",
      suggestedAction: action,
    });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

app.post("/api/gemini/transcribe", aiRateLimit, async (req, res) => {
  try {
    if (!audioAi) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const audioBase64 = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64.trim() : "";
    const mimeTypeRaw = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "audio/webm";
    const allowedMime = ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg", "audio/mp3", "audio/x-m4a"];
    const baseMime = mimeTypeRaw.split(";")[0].toLowerCase();
    const mimeType = allowedMime.includes(baseMime) ? baseMime : "audio/webm";

    if (!audioBase64 || audioBase64.length > 6_000_000) {
      res.status(400).json({ error: "Ungültige oder zu große Audiodatei." });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        {
          type: "audio",
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: "text",
          text: "Transkribiere diese kurze deutsche Sprachnotiz wortgetreu inklusive Zahlenangaben. Gib nur das Transkript zurück.",
        },
      ],
      store: false,
    });

    res.json({
      transcript: (interaction.output_text || "").trim(),
    });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

app.post("/api/gemini/tts", aiRateLimit, async (req, res) => {
  try {
    if (!audioAi) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 700) : "";
    if (!text) {
      res.status(400).json({ error: "Kein Text für die Sprachausgabe übergeben." });
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text,
          annotations: [
            {
              type: "speech_metadata",
              style: "Ruhig, sachlich, freundlich, klares Hochdeutsch",
            },
          ],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [{ language: "de-DE", voice: "Kore" }],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "Es wurde keine Audioausgabe erzeugt." });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

app.post("/api/gemini/analyze-workout", aiRateLimit, async (req, res) => {
  try {
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const workout = req.body?.workout;
    if (!workout || typeof workout !== "object") {
      res.status(400).json({ error: "Keine Trainingsdaten für die Auswertung übergeben." });
      return;
    }

    const metrics = req.body?.metrics && typeof req.body.metrics === "object" ? req.body.metrics : null;

    const summary = JSON.stringify({
      title: String(workout.title || "Training").slice(0, 100),
      durationMinutes: Math.round(Number(workout.durationSeconds || 0) / 60),
      totalSets: Number(workout.totalSets || 0),
      totalVolumeKg: Math.round(Number(workout.totalVolumeKg || 0)),
      rpe: workout.rpe ?? null,
      exercises: Array.isArray(workout.exercises)
        ? workout.exercises.slice(0, 15).map((e: Record<string, unknown>) => ({
            name: String(e.name || "").slice(0, 60),
            completedSets: Array.isArray(e.sets) ? e.sets.filter((s: Record<string, unknown>) => s.done).length : 0,
          }))
        : [],
      metrics,
    });

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: [
        `Erstelle eine datenbasierte, ehrliche, evidenzbasierte Trainingsauswertung auf Deutsch (max. 4 kurze, präzise Punkte mit Bezug auf die echten Zahlen):`,
        `1. Muskelverteilung & Satzvolumen (inkl. Vergleich zum 7-Tage-Richtwert).`,
        `2. Belastungs- und Volumenvergleich gegenüber der vorherigen Einheit.`,
        `3. Konkreter Progressions- oder Regenerationsschritt für die nächste Einheit (ggf. Deload-Hinweis beachten).`,
        `4. Kurze Einordnung der Evidenz/Datenbasis (ohne erfundene Prozentwerte oder Scores).`,
        `Trainings- und Verlaufsdaten: ${summary}`,
      ].join("\n"),
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    res.json({
      analysis: (interaction.output_text || "").trim(),
    });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

const ALLOWED_EQUIPMENT = new Set<EquipmentId>([
  "bodyweight",
  "floor_mat",
  "chair_sturdy",
  "table_sturdy",
  "dumbbells",
  "barbell",
  "bench",
  "pullup_bar",
  "resistance_bands",
  "cables",
  "machines",
  "kettlebell",
]);

const PLAN_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    rationale: { type: "string" },
    selectedStudyIds: {
      type: "array",
      items: { type: "string" },
    },
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          dayIndex: { type: "number" },
          isRestDay: { type: "boolean" },
          focus: { type: "string" },
          estimatedMinutes: { type: "number" },
          exercises: {
            type: "array",
            items: {
              type: "object",
              properties: {
                exerciseId: { type: "string" },
                sets: { type: "number" },
                reps: { type: "string" },
                restSec: { type: "number" },
                rir: { type: "string" },
                progressionRule: { type: "string" },
                techniqueCue: { type: "string" },
              },
              required: ["exerciseId", "sets", "reps", "restSec", "rir", "progressionRule"],
            },
          },
        },
        required: ["dayIndex", "isRestDay", "focus", "estimatedMinutes", "exercises"],
      },
    },
  },
  required: ["name", "rationale", "days"],
};

app.post("/api/gemini/generate-plan", aiRateLimit, async (req, res) => {
  try {
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const rawProfile = req.body?.profile && typeof req.body.profile === "object" ? req.body.profile : {};
    const rawEquip = Array.isArray(req.body?.equipment) ? req.body.equipment : ["bodyweight", "floor_mat"];
    const equipment: EquipmentId[] = Array.from(
      new Set(
        rawEquip
          .map((eq: unknown) => String(eq))
          .filter((eq: string): eq is EquipmentId => ALLOWED_EQUIPMENT.has(eq as EquipmentId))
      )
    );
    if (!equipment.includes("bodyweight")) {
      equipment.unshift("bodyweight");
    }

    const age = Number.isFinite(Number(rawProfile.age)) ? Math.max(12, Math.min(120, Math.round(Number(rawProfile.age)))) : undefined;
    const weightKg = Number.isFinite(Number(rawProfile.weightKg)) ? Math.max(25, Math.min(350, Number(rawProfile.weightKg))) : undefined;
    const heightCm = Number.isFinite(Number(rawProfile.heightCm)) ? Math.max(100, Math.min(250, Number(rawProfile.heightCm))) : undefined;
    const daysPerWeek = Number.isFinite(Number(rawProfile.daysPerWeek))
      ? Math.max(1, Math.min(7, Math.round(Number(rawProfile.daysPerWeek))))
      : 3;
    const sessionMinutes = Number.isFinite(Number(rawProfile.sessionMinutes))
      ? Math.max(15, Math.min(180, Math.round(Number(rawProfile.sessionMinutes))))
      : 45;
    const goalLabel = typeof rawProfile.goalLabel === "string" ? rawProfile.goalLabel.slice(0, 64) : "Muskelaufbau";
    const experience =
      rawProfile.experienceLevel === "Fortgeschritten"
        ? "Fortgeschritten"
        : rawProfile.experienceLevel === "Mittel"
          ? "Mittel"
          : "Einsteiger";
    const restrictions = typeof rawProfile.restrictions === "string" ? rawProfile.restrictions.trim().slice(0, 400) : "";
    const focusMuscles = Array.isArray(rawProfile.focusMuscles)
      ? rawProfile.focusMuscles.slice(0, 7).map((m: unknown) => String(m).slice(0, 32) as MuscleGroup)
      : [];
    const environmentName = typeof req.body?.environmentName === "string"
      ? req.body.environmentName.trim().slice(0, 80)
      : "Standard";

    // RAG Retrieval Step: Filter equipment + focus + injury restrictions BEFORE calling Gemini
    const ragCandidates = queryExercisesForRAG({
      availableEquipment: equipment,
      focusMuscles,
      restrictions,
      maxCandidates: 28,
    });
    const catalogDigest = getCatalogPromptDigest(equipment, restrictions).slice(0, 28);
    const catalogJson = JSON.stringify(
      (ragCandidates.length ? ragCandidates : catalogDigest).map((e) => ({
        id: e.id,
        name: e.name,
        muscle: e.primaryMuscle,
        subMuscles: e.subMuscles,
        type: e.trainingType,
        pattern: e.pattern,
        difficulty: e.difficulty,
        defaultSets: e.defaultSets,
        defaultReps: e.defaultReps,
        defaultRestSec: e.defaultRestSec,
        evidenceType: e.evidenceType,
        studyIds: e.studyIds,
      }))
    );

    const studyDigest = JSON.stringify(
      SCIENTIFIC_STUDIES.map((s) => ({
        id: s.id,
        shortTitle: s.shortTitle,
        pmid: s.pmid || null,
        finding: s.keyFindingsDe[0],
      }))
    );

    const isMinor = typeof age === "number" && age < 18;

    const prompt = [
      `Du arbeitest als wissenschaftlich fundierter Hypertrophie- und Krafttrainingsplaner (RAG-Pipeline).`,
      `Erstelle einen realistischen, evidenzbasierten 7-Tage-Wochenplan (dayIndex 0=Montag bis 6=Sonntag) auf Deutsch.`,
      `Nutzerprofil:`,
      `- Ziel: ${goalLabel}`,
      `- Erfahrung: ${experience}`,
      `- Trainingstage pro Woche: genau ${daysPerWeek} (restliche Tage isRestDay=true, exercises=[])`,
      `- Zeitbudget pro Einheit: ca. ${sessionMinutes} Minuten`,
      `- Umgebung: ${environmentName}`,
      age ? `- Alter: ${age} Jahre${isMinor ? ` -> WICHTIG: ${TRAINING_SCIENCE_RULES.minorsSafetyGuardrail}` : ""}` : "",
      weightKg ? `- Körpergewicht: ${weightKg} kg` : "",
      heightCm ? `- Körpergröße: ${heightCm} cm` : "",
      focusMuscles.length > 0 ? `- Fokus-Muskelgruppen (etwas höher priorisieren): ${focusMuscles.join(", ")}` : "",
      restrictions ? `- Einschränkungen/Verletzungen (gelenkschonende Auswahl beachten): ${restrictions}` : "",
      ``,
      `Wissenschaftliche Leitplanken:`,
      `- ${TRAINING_SCIENCE_RULES.hypertrophyVolumePerMuscleAdult}`,
      `- ${TRAINING_SCIENCE_RULES.hypertrophyRirRange}`,
      `- ${TRAINING_SCIENCE_RULES.variationRule} (keine redundanten Doppel-Übungen pro Tag)`,
      `- ${TRAINING_SCIENCE_RULES.emgGuardrail}`,
      ``,
      `Verifizierte Studien-Referenzen (selectedStudyIds darf NUR diese IDs enthalten):`,
      studyDigest,
      ``,
      `GEFILTERTE ÜBUNGS-KANDIDATEN (verwende AUSSCHLIESSLICH exakt diese exerciseId-Werte, erfinde NIEMALS neue IDs):`,
      catalogJson,
      ``,
      `Plan-Struktur:`,
      `- Gib genau 7 Tage zurück (dayIndex 0 bis 6).`,
      `- Ordne zuerst Verbundübungen, dann Isolationsübungen.`,
      `- Gib pro Übung eine kurze, hilfreiche "techniqueCue" (1 kurzer Satz zu Ausführung/Dehnung) sowie "progressionRule".`,
      `- "rationale" soll kurz (2–4 Sätze) begründen, warum diese Übungen, das Volumen und die Aufteilung wissenschaftlich zum Profil passen.`,
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: PLAN_RESPONSE_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim() || "";
    const parsed = JSON.parse(rawText);
    res.json({ plan: parsed, catalogSize: catalogDigest.length });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

app.post("/api/gemini/rank-exercises", aiRateLimit, async (req, res) => {
  try {
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const subMuscleId = String(req.body?.subMuscleId || "") as SubMuscleGroupId;
    const environmentId = String(req.body?.environmentId || "") as HypertrophyEnvironmentId;
    const goal = typeof req.body?.goal === "string" ? req.body.goal.slice(0, 64) : "Muskelaufbau";
    const age = Number.isFinite(Number(req.body?.age)) ? Number(req.body.age) : undefined;

    const subMeta = SUB_MUSCLE_BY_ID.get(subMuscleId);
    if (!subMeta) {
      res.status(400).json({ error: "Ungültige Muskelgruppe für das Ranking." });
      return;
    }

    const ranking = getRankingForSubMuscleAndEnv(subMuscleId, environmentId);
    if (ranking.length === 0) {
      res.json({
        commentary:
          "Für diese Kombination aus Muskelgruppe und Umgebung liegen in der kuratierten Datenbank aktuell keine eigenständigen, ausreichend geeigneten Übungen vor.",
        usedStudyIds: [],
      });
      return;
    }

    const relevantStudies = SCIENTIFIC_STUDIES.filter((s) =>
      ranking.some((r) => r.studyIds.includes(s.id))
    ).map((s) => ({ id: s.id, title: s.shortTitle, pmid: s.pmid || null }));

    const prompt = [
      `Erkläre auf Deutsch in 3–4 ruhigen, sachlichen Sätzen dieses wissenschaftliche Übungsranking für „${subMeta.label}“ (${environmentId}).`,
      `Ziel des Nutzers: ${goal}${age && age < 18 ? " (Minderjährig: moderates Volumen und Technik betonen)" : ""}`,
      `Gerankte Übungen aus unserer Datenbank (zeige exakt diese ohne neue zu erfinden):`,
      JSON.stringify(
        ranking.map((r) => ({
          rank: r.rank,
          id: r.exerciseId,
          evidenceType: r.evidenceType,
          biomechanics: r.biomechanicsSummaryDe,
          studies: r.studyIds,
        }))
      ),
      `Verfügbare Studien: ${JSON.stringify(relevantStudies)}`,
      `Wichtige Regeln: Trenne klar zwischen direkter Hypertrophie-Evidenz und biomechanischer Einschätzung (Kraftkurve, gedehnte Position, Stabilität, Reiz/Ermüdungs-Verhältnis). Behaupte niemals, dass EMG allein höheres Muskelwachstum beweist, und erfinde keine Prozentwerte.`,
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    res.json({
      commentary: (interaction.output_text || "").trim(),
      usedStudyIds: relevantStudies.map((s) => s.id),
    });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

/* ---------------- Firebase ID Token Verification (No IAM Required) ---------------- */

let cachedFirebaseProjectId = "";
try {
  const cfgPath = path.resolve(__dirname, "firebase-applet-config.json");
  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf-8"));
  cachedFirebaseProjectId = typeof cfg.projectId === "string" ? cfg.projectId : "";
} catch {
  cachedFirebaseProjectId = "";
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;
async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
  );
  if (!resp.ok) throw new Error("Failed to load token certs");
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get("cache-control") || "";
  const match = cc.match(/max-age=(\d+)/);
  const maxAgeMs = match ? Math.min(3600, Math.max(60, Number(match[1]))) * 1000 : 1800_000;
  cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
  return certs;
}

function decodeJwtPart(part: string): Record<string, unknown> {
  const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, "base64").toString("utf-8")) as Record<string, unknown>;
}

async function verifyAdminBearer(authHeader?: string): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith("Bearer ") || !cachedFirebaseProjectId) return false;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  try {
    const header = decodeJwtPart(parts[0]);
    const payload = decodeJwtPart(parts[1]);
    const kid = typeof header.kid === "string" ? header.kid : "";
    if (header.alg !== "RS256" || !kid) return false;

    const certs = await getGoogleSecureTokenCerts();
    const cert = certs[kid];
    if (!cert) return false;

    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sigBuf = Buffer.from(
      parts[2].replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (parts[2].length % 4)) % 4),
      "base64"
    );
    if (!verifier.verify(cert, sigBuf)) return false;

    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${cachedFirebaseProjectId}`;
    if (payload.iss !== expectedIss || payload.aud !== cachedFirebaseProjectId) return false;
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) return false;
    if (typeof payload.sub !== "string" || !payload.sub) return false;
    if (payload.email_verified !== true || typeof payload.email !== "string") return false;

    return isAdminEmail(payload.email);
  } catch {
    return false;
  }
}

/* ---------------- Public Leaderboard (Time-Scheduled Bots, Admin-Only Flag) ---------------- */

app.get("/api/leaderboard", async (req, res) => {
  try {
    const season = req.query.season === "alltime" ? "alltime" : "weekly";
    const now = new Date();
    const isVerifiedAdmin = await verifyAdminBearer(req.headers.authorization);
    const rawBots = generateScheduledLeaderboardBots(now);

    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const joinedTodayCount = rawBots.filter((b) => b.joinedAtIso.startsWith(todayKey)).length;

    const sorted = [...rawBots].sort((a, b) =>
      season === "weekly" ? b.weeklyXp - a.weeklyXp || b.totalXp - a.totalXp : b.totalXp - a.totalXp || b.weeklyXp - a.weeklyXp
    );

    const entries = sorted.map((entry) => {
      if (isVerifiedAdmin) {
        return entry;
      }
      // Strictly strip isBot for non-admin clients so bot metadata is never leaked
      const { isBot: _omitted, ...publicEntry } = entry;
      return publicEntry;
    });

    res.json({
      season,
      weekKey: getIsoWeekKey(now),
      isAdminView: isVerifiedAdmin,
      joinedTodayCount,
      entries,
    });
  } catch {
    res.status(500).json({ error: "Leaderboard konnte gerade nicht geladen werden." });
  }
});

/* ---------------- Scientific Muscle-Gain Projection Analysis ---------------- */

app.post("/api/gemini/muscle-projection", aiRateLimit, async (req, res) => {
  try {
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY ist auf dem Server noch nicht konfiguriert.",
        code: "GEMINI_NOT_CONFIGURED",
      });
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const weightKg = Number.isFinite(Number(body.weightKg)) ? Math.max(30, Math.min(250, Number(body.weightKg))) : 75;
    const age = Number.isFinite(Number(body.age)) ? Math.max(12, Math.min(120, Math.round(Number(body.age)))) : undefined;
    const experience =
      body.experienceLevel === "Fortgeschritten"
        ? "Fortgeschritten"
        : body.experienceLevel === "Mittel"
          ? "Mittel"
          : "Einsteiger";
    const daysPerWeek = Number.isFinite(Number(body.daysPerWeek))
      ? Math.max(1, Math.min(7, Math.round(Number(body.daysPerWeek))))
      : 3;
    const proteinPerKg = Number.isFinite(Number(body.proteinPerKg))
      ? Math.max(0.8, Math.min(3.2, Number(body.proteinPerKg)))
      : 1.62;
    const takesCreatine = Boolean(body.takesCreatine);
    const consistencyPct = Number.isFinite(Number(body.consistencyPct))
      ? Math.max(10, Math.min(100, Math.round(Number(body.consistencyPct))))
      : 80;
    const yearlyRange = typeof body.yearlyRange === "string" ? body.yearlyRange.slice(0, 40) : "";

    const prompt = [
      `Erstelle eine kurze, nüchterne, evidenzbasierte Einschätzung auf Deutsch (3–4 kompakte Sätze, keine Versprechen, keine erfundenen Studien).`,
      `Daten:`,
      `- Erfahrung: ${experience}`,
      `- Gewicht: ${weightKg} kg`,
      age ? `- Alter: ${age} Jahre${age < 18 ? " (Minderjährig: keine Supplement-Dosierempfehlungen, Fokus auf Technik & Schlaf)" : ""}` : "",
      `- Trainingstage: ${daysPerWeek}×/Woche (geschätzte Konstanz: ${consistencyPct} %)`,
      `- Proteinzufuhr: ${proteinPerKg.toFixed(2).replace(".", ",")} g/kg (~${Math.round(weightKg * proteinPerKg)} g/Tag)`,
      `- Optionales Kreatin: ${takesCreatine ? "ja (trenn klar Anfangs-Wassereinlagerung im Muskel von langfristigem Trainingseffekt, keine Pflicht)" : "nein"}`,
      yearlyRange ? `- Berechnete Bandbreite: ${yearlyRange} kg Muskelaufbau/Jahr` : "",
      ``,
      `Erkläre kurz: (1) Warum ~1,6–2,2 g/kg Protein laut Meta-Analyse (Morton et al., 2018, BJSM) das effiziente Plateau bilden (im Vergleich zu höheren Werten wie 2,7 g/kg), (2) welcher Hebel für diesen Nutzer aktuell den größten Zuwachs bringt (Konstanz, Progression, Schlaf).`,
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction: COACH_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    res.json({
      analysis: (interaction.output_text || "").trim(),
    });
  } catch (err) {
    const safe = getSafeErrorMessage(err);
    res.status(safe.status).json({ error: safe.message });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API-Endpunkt nicht gefunden." });
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`FORM server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
