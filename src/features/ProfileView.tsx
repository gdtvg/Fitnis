import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Card, EmptyState, SegmentedControl, Separator, Switch } from "@lenso/ui";
import {
  Check,
  Copy,
  Download,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Square,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from "lucide-react";
import type {
  AppState,
  ChatMessage,
  CoachSuggestedAction,
  Difficulty,
  FriendRecord,
  PrivacySettings,
  ProfileSubTab,
  ThemeMode,
  UnitSystem,
} from "@/src/types/fitness";
import { AquariumPrompt } from "@/src/components/ui/aquarium-prompt";
import { LeaderboardPanel } from "@/src/features/LeaderboardPanel";
import { usePWAInstall } from "@/src/hooks/usePWAInstall";

interface ProfileViewProps {
  state: AppState;
  isDemo: boolean;
  isAdmin?: boolean;
  emailVerified?: boolean;
  onSendVerificationEmail?: () => void;
  geminiConfigured: boolean | null;
  onUpdateProfile: (patch: Partial<AppState["profile"]>) => void;
  onUpdatePrivacy: (patch: Partial<PrivacySettings>) => void;
  onAddChatMessage: (msg: ChatMessage) => void;
  onConfirmCoachAction: (msgId: string, action: CoachSuggestedAction) => void;
  onDismissCoachAction: (msgId: string) => void;
  onClearChat: () => void;
  onAddFriendByCode: (code: string) => void;
  onUpdateFriendStatus: (id: string, status: FriendRecord["status"]) => void;
  onRemoveFriend: (id: string) => void;
  onCreateGroup: (name: string, metric: "workouts" | "days" | "xp") => void;
  onExportData: () => void;
  onOpenWalkthrough?: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

export function ProfileView({
  state,
  isDemo,
  isAdmin = false,
  emailVerified = false,
  onSendVerificationEmail,
  geminiConfigured,
  onUpdateProfile,
  onUpdatePrivacy,
  onAddChatMessage,
  onConfirmCoachAction,
  onDismissCoachAction,
  onClearChat,
  onAddFriendByCode,
  onUpdateFriendStatus,
  onRemoveFriend,
  onCreateGroup,
  onExportData,
  onOpenWalkthrough,
  onSignOut,
  onDeleteAccount,
}: ProfileViewProps) {
  const [subTab, setSubTab] = useState<ProfileSubTab>("coach");
  const [aquariumEnabled, setAquariumEnabled] = useState(true);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [micConsentSeen, setMicConsentSeen] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const speakingMsgIdRef = useRef<string | null>(null);

  const stopSpeaking = () => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    speakingMsgIdRef.current = null;
    setSpeakingId(null);
    setTtsLoadingId(null);
  };

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  // Friends state
  const [friendCodeInput, setFriendCodeInput] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupMetric, setGroupMetric] = useState<"workouts" | "days" | "xp">("days");

  // PWA install
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const sendToGemini = async (text: string) => {
    setChatError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now().toString(36)}`,
      role: "user",
      text,
      createdAt: new Date().toISOString(),
    };
    onAddChatMessage(userMsg);
    setChatLoading(true);

    try {
      const activeEnv = state.environments.find((e) => e.id === state.profile.activeEnvironmentId);
      const recentSummary = state.profile.privacy.allowAiContext
        ? `Letzte ${Math.min(5, state.workouts.length)} Einheiten: ${state.workouts
            .slice(0, 5)
            .map((w) => `${w.dateKey} ${w.title} (${w.totalSets} Sätze)`)
            .join(", ")}`
        : undefined;

      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          context: {
            activeEnvironment: activeEnv?.name,
            unitSystem: state.profile.unitSystem,
            recentSummary,
          },
          history: state.chatMessages.slice(-4).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setChatError(data.error || "Der Gemini-Dienst konnte gerade nicht antworten.");
        return;
      }

      onAddChatMessage({
        id: `a-${Date.now().toString(36)}`,
        role: "assistant",
        text: data.reply,
        createdAt: new Date().toISOString(),
        suggestedAction: data.suggestedAction || null,
      });
    } catch {
      setChatError("Keine Verbindung zum Server. Bitte prüfe dein Netzwerk und versuche es erneut.");
    } finally {
      setChatLoading(false);
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const toggleMicrophone = async () => {
    if (recording) {
      stopRecording();
      return;
    }
    setChatError(null);
    if (!micConsentSeen) {
      setMicConsentSeen(true);
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setChatError("Dein Browser unterstützt keine direkte Audioaufnahme. Nutze einfach das Textfeld.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = String(reader.result || "").split(",")[1] || "";
          if (!base64) return;
          setChatLoading(true);
          try {
            const resp = await fetch("/api/gemini/transcribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ audioBase64: base64, mimeType: blob.type || "audio/webm" }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              setChatError(data.error || "Sprachaufnahme konnte nicht transkribiert werden.");
              return;
            }
            if (data.transcript) {
              await sendToGemini(data.transcript);
            }
          } catch {
            setChatError("Transkription fehlgeschlagen.");
          } finally {
            setChatLoading(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setChatError("Mikrofonzugriff wurde nicht erlaubt. Du kannst den KI-Coach jederzeit per Text nutzen.");
    }
  };

  const speakMessage = async (msg: ChatMessage) => {
    // Re-tapping the currently active/loading message stops playback immediately
    if (speakingMsgIdRef.current === msg.id) {
      stopSpeaking();
      return;
    }
    // Always stop any previous playback/request before starting a new one
    stopSpeaking();

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    speakingMsgIdRef.current = msg.id;
    setSpeakingId(msg.id);
    setTtsLoadingId(msg.id);
    setChatError(null);

    try {
      const resp = await fetch("/api/gemini/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: msg.text }),
        signal: controller.signal,
      });
      const data = await resp.json();
      if (speakingMsgIdRef.current !== msg.id) return;
      if (!resp.ok || !data.audioBase64) {
        stopSpeaking();
        setChatError(data.error || "Sprachausgabe aktuell nicht verfügbar.");
        return;
      }
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) stopSpeaking();
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          stopSpeaking();
          setChatError("Sprachausgabe konnte nicht abgespielt werden.");
        }
      };
      setTtsLoadingId(null);
      await audio.play();
    } catch (err) {
      if ((err instanceof DOMException && err.name === "AbortError") || speakingMsgIdRef.current !== msg.id) {
        return;
      }
      stopSpeaking();
      setChatError("Sprachausgabe konnte nicht gestartet werden.");
    } finally {
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
    }
  };

  const handleCopyFriendCode = async () => {
    try {
      await navigator.clipboard.writeText(state.profile.friendCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleAddFriend = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = friendCodeInput.trim().toUpperCase();
    if (!cleaned) return;
    onAddFriendByCode(cleaned);
    setFriendCodeInput("");
  };

  const handleCreateGroup = (e: FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    onCreateGroup(groupName.trim(), groupMetric);
    setGroupName("");
  };

  const acceptedFriends = state.friends.filter((f) => f.status === "accepted");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--form-ink-primary)]">
          Profil
        </h1>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--form-ink-secondary)]">
          <span>
            {state.profile.displayName}
            {isDemo ? " · Demo-Modus" : state.profile.email ? ` · ${state.profile.email}` : ""}
          </span>
          {!isDemo && isAdmin && emailVerified && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--form-accent)]">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </span>
          )}
          {!isDemo && isAdmin && !emailVerified && onSendVerificationEmail && (
            <button
              type="button"
              onClick={onSendVerificationEmail}
              className="text-xs font-medium text-amber-500 underline-offset-4 hover:underline"
            >
              E-Mail bestätigen (für Admin-Status)
            </button>
          )}
        </p>
      </div>

      <SegmentedControl
        aria-label="Profilbereiche"
        value={subTab}
        onValueChange={(v) => setSubTab(v as ProfileSubTab)}
        items={[
          { value: "coach", label: "Coach" },
          { value: "leaderboard", label: "Liga" },
          { value: "freunde", label: "Freunde" },
          { value: "einstellungen", label: "Konto" },
        ]}
      />

      {/* LEADERBOARD TAB */}
      {subTab === "leaderboard" && (
        <LeaderboardPanel
          state={state}
          isDemo={isDemo}
          onUpdateProfile={onUpdateProfile}
        />
      )}

      {/* AI COACH TAB */}
      {subTab === "coach" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--form-ink-secondary)]">
            <span>
              {geminiConfigured === false
                ? "Gemini-Server-Key noch nicht hinterlegt (Settings > Secrets)."
                : "Serverseitiger Gemini-Coach · Roh-Audio wird nicht gespeichert."}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAquariumEnabled((v) => !v)}
                className="underline-offset-4 hover:underline"
              >
                {aquariumEnabled ? "Animation pausieren" : "Animation aktivieren"}
              </button>
              {state.chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearChat}
                  className="underline-offset-4 hover:underline"
                >
                  Verlauf leeren
                </button>
              )}
            </div>
          </div>

          {/* Chat history (Lenso-styled clean bubbles) */}
          <Card style={{ padding: "20px" }}>
            <div className="max-h-[380px] space-y-3 overflow-y-auto">
              {state.chatMessages.length === 0 ? (
                <EmptyState>
                  <EmptyState.Content>
                    <EmptyState.Icon variant="circle">
                      <MessageSquare className="h-5 w-5" aria-hidden="true" />
                    </EmptyState.Icon>
                    <EmptyState.Message>
                      <EmptyState.Title>Bereit für deinen ersten Befehl</EmptyState.Title>
                      <EmptyState.Description>
                        Schreib oder sprich deinen ersten Trainings- oder Ernährungsbefehl unten ins Eingabefeld.
                      </EmptyState.Description>
                    </EmptyState.Message>
                  </EmptyState.Content>
                </EmptyState>
              ) : (
              state.chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[var(--form-accent)] text-white"
                        : "bg-[var(--form-surface-2)] text-[var(--form-ink-primary)]"
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.role === "assistant" && (
                      <button
                        type="button"
                        aria-pressed={speakingId === msg.id}
                        aria-label={speakingId === msg.id ? "Vorlesen stoppen" : "Nachricht vorlesen"}
                        onClick={() => void speakMessage(msg)}
                        className={`mt-2 inline-flex min-h-[28px] items-center gap-1.5 text-[11px] font-medium transition-colors ${
                          speakingId === msg.id
                            ? "text-[var(--form-accent)]"
                            : "text-[var(--form-ink-tertiary)] hover:text-[var(--form-ink-primary)]"
                        }`}
                      >
                        {speakingId === msg.id ? (
                          <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {speakingId === msg.id
                          ? ttsLoadingId === msg.id
                            ? "Lädt… (Stoppen)"
                            : "Stopp"
                          : "Vorlesen"}
                      </button>
                    )}
                  </div>

                  {/* Confirmation preview card — AI NEVER mutates data silently */}
                  {msg.suggestedAction && !msg.actionConfirmed && !msg.actionDismissed && (
                    <div className="mt-2 w-full max-w-sm rounded-2xl border border-[var(--form-accent)]/40 bg-[var(--form-surface-2)] p-3.5 text-xs">
                      <div className="font-semibold text-[var(--form-ink-primary)]">
                        Vorschau vor dem Speichern
                      </div>
                      <p className="mt-1 text-[var(--form-ink-secondary)]">
                        {msg.suggestedAction.summary ||
                          (msg.suggestedAction.type === "log_hydration"
                            ? `${msg.suggestedAction.amountMl} ml ${msg.suggestedAction.label || "Wasser"}`
                            : msg.suggestedAction.type === "log_nutrition"
                              ? `${msg.suggestedAction.name} · ${msg.suggestedAction.proteinGrams} g Protein (Schätzung)`
                              : msg.suggestedAction.type === "log_workout_set"
                                ? `${msg.suggestedAction.exerciseName}: ${msg.suggestedAction.sets} × ${msg.suggestedAction.reps}${msg.suggestedAction.weightKg ? ` (${msg.suggestedAction.weightKg} kg)` : ""}`
                                : `Trainingsplan anpassen (${msg.suggestedAction.targetPreset})`)}
                      </p>
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          variant="prominent"
                          onClick={() => onConfirmCoachAction(msg.id, msg.suggestedAction!)}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Bestätigen
                        </Button>
                        <Button
                          size="sm"
                          variant="bordered"
                          onClick={() => onDismissCoachAction(msg.id)}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" /> Verwerfen
                        </Button>
                      </div>
                    </div>
                  )}
                  {msg.actionConfirmed && (
                    <span className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                      Bestätigt und gespeichert
                    </span>
                  )}
                </div>
              ))
              )}
            </div>
          </Card>

          {chatError && (
            <div role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
              {chatError}
            </div>
          )}

          {micConsentSeen && recording && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--form-accent)]/40 bg-[var(--form-accent)]/10 px-4 py-2.5 text-xs">
              <span>Aufnahme läuft… Audio wird nach dem Stoppen nur zur Transkription übertragen und nicht gespeichert.</span>
              <button type="button" onClick={stopRecording} className="font-semibold text-[var(--form-accent)]">
                Stoppen
              </button>
            </div>
          )}

          {/* 21st.dev AquariumPrompt wired to real Gemini backend + Lenso Microphone button */}
          <AquariumPrompt
            title="Was steht heute an?"
            placeholder="Frag deinen Coach…"
            fish={20}
            animationEnabled={aquariumEnabled}
            loading={chatLoading}
            onSubmit={(txt) => void sendToGemini(txt)}
            leadingControl={
              <button
                type="button"
                onClick={() => void toggleMicrophone()}
                aria-label={recording ? "Aufnahme stoppen" : "Spracheingabe starten"}
                className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                  recording
                    ? "bg-red-500 text-white"
                    : "bg-black/10 text-[#0b232d] hover:bg-black/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                }`}
              >
                {recording ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            }
          />
        </div>
      )}

      {/* FRIENDS TAB */}
      {subTab === "freunde" && (
        <div className="space-y-4">
          <Card style={{ padding: "20px" }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[var(--form-ink-tertiary)]">Dein privater Freundschaftscode</div>
                <div className="mt-1 font-mono text-xl font-semibold tracking-wider tabular-nums">
                  {state.profile.friendCode}
                </div>
              </div>
              <Button variant="bordered" onClick={() => void handleCopyFriendCode()}>
                {copiedCode ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copiedCode ? "Kopiert" : "Code kopieren"}
              </Button>
            </div>
            <form onSubmit={handleAddFriend} className="mt-4 flex gap-2">
              <input
                type="text"
                maxLength={16}
                value={friendCodeInput}
                onChange={(e) => setFriendCodeInput(e.target.value)}
                placeholder="Freundschaftscode eingeben"
                aria-label="Freundschaftscode"
                className="form-input flex-1 uppercase placeholder:normal-case"
              />
              <Button type="submit" variant="prominent" style={{ height: "44px" }}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Anfragen
              </Button>
            </form>
            <p className="mt-2 text-xs text-[var(--form-ink-tertiary)]">
              Freundschaften erfordern beidseitige Bestätigung. Gewicht, Körpermaße, Mahlzeiten und Supplemente bleiben immer privat.
            </p>
          </Card>

          <Card style={{ padding: "20px" }}>
            <h2 className="text-base font-semibold">Was Freunde sehen dürfen (Opt-in)</h2>
            <div className="mt-3 divide-y divide-[var(--form-border)] text-sm">
              <div className="flex items-center justify-between py-3">
                <span>Anzahl abgeschlossener Workouts</span>
                <Switch
                  checked={state.profile.privacy.shareWorkouts}
                  onCheckedChange={(v: boolean) => onUpdatePrivacy({ shareWorkouts: v })}
                  aria-label="Workouts teilen"
                >
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch>
              </div>
              <div className="flex items-center justify-between py-3">
                <span>Aktive Trainingstage</span>
                <Switch
                  checked={state.profile.privacy.shareDays}
                  onCheckedChange={(v: boolean) => onUpdatePrivacy({ shareDays: v })}
                  aria-label="Trainingstage teilen"
                >
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch>
              </div>
              <div className="flex items-center justify-between py-3">
                <span>Konstanz-XP</span>
                <Switch
                  checked={state.profile.privacy.shareXp}
                  onCheckedChange={(v: boolean) => onUpdatePrivacy({ shareXp: v })}
                  aria-label="XP teilen"
                >
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch>
              </div>
            </div>
          </Card>

          <Card style={{ padding: "20px" }}>
            <h2 className="text-base font-semibold">Freunde & privates Leaderboard</h2>
            {state.friends.length === 0 ? (
              <div className="mt-3">
                <EmptyState>
                  <EmptyState.Content>
                    <EmptyState.Icon variant="circle">
                      <Users className="h-5 w-5" aria-hidden="true" />
                    </EmptyState.Icon>
                    <EmptyState.Message>
                      <EmptyState.Title>Noch keine Freunde verbunden</EmptyState.Title>
                      <EmptyState.Description>
                        Teile deinen Code nur mit Personen, denen du vertraust.
                      </EmptyState.Description>
                    </EmptyState.Message>
                  </EmptyState.Content>
                </EmptyState>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--form-border)] text-sm">
                {state.friends.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="font-medium">{f.displayName}</div>
                      <div className="text-xs text-[var(--form-ink-tertiary)]">{f.sharedFieldsLabel}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {f.status === "pending_incoming" && (
                        <>
                          <Button size="sm" variant="prominent" onClick={() => onUpdateFriendStatus(f.id, "accepted")}>
                            Annehmen
                          </Button>
                          <Button size="sm" variant="bordered" onClick={() => onRemoveFriend(f.id)}>
                            Ablehnen
                          </Button>
                        </>
                      )}
                      {f.status === "accepted" && (
                        <span className="text-xs font-medium tabular-nums text-[var(--form-ink-secondary)]">
                          {f.workoutsCount !== undefined ? `${f.workoutsCount} W.` : ""}
                          {f.activeDays !== undefined ? ` · ${f.activeDays} T.` : ""}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveFriend(f.id)}
                        className="text-xs text-[var(--form-ink-tertiary)] hover:text-red-400"
                      >
                        Entfernen
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {acceptedFriends.length > 0 && (
              <form onSubmit={handleCreateGroup} className="mt-5 flex flex-col gap-2 border-t border-[var(--form-border)] pt-4 sm:flex-row">
                <input
                  type="text"
                  maxLength={60}
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Neue private Challenge"
                  aria-label="Challenge Name"
                  className="form-input h-10 flex-1 px-3"
                />
                <select
                  value={groupMetric}
                  onChange={(e) => setGroupMetric(e.target.value as "workouts" | "days" | "xp")}
                  aria-label="Challenge Kennzahl"
                  className="form-select h-10"
                >
                  <option value="days">Trainingstage</option>
                  <option value="workouts">Workouts</option>
                  <option value="xp">Konstanz-XP</option>
                </select>
                <Button type="submit" size="sm" variant="bordered">
                  Erstellen
                </Button>
              </form>
            )}
          </Card>
        </div>
      )}

      {/* SETTINGS TAB */}
      {subTab === "einstellungen" && (
        <div className="space-y-4">
          <Card style={{ padding: "20px" }}>
            <div className="space-y-4">
              <h2 className="text-base font-semibold">Darstellung & Einheiten</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs text-[var(--form-ink-secondary)]">Erscheinungsbild</label>
                  <SegmentedControl
                    aria-label="Farbschema"
                    value={state.profile.theme}
                    onValueChange={(v) => onUpdateProfile({ theme: v as ThemeMode })}
                    items={[
                      { value: "dark", label: "Dunkel" },
                      { value: "light", label: "Hell" },
                      { value: "system", label: "System" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-[var(--form-ink-secondary)]">Einheitensystem</label>
                  <SegmentedControl
                    aria-label="Einheitensystem"
                    value={state.profile.unitSystem}
                    onValueChange={(v) => onUpdateProfile({ unitSystem: v as UnitSystem })}
                    items={[
                      { value: "kg", label: "Kilogramm" },
                      { value: "lb", label: "Pfund" },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-[var(--form-ink-secondary)]">
                  Erfahrungsstufe & Informationsdichte
                </label>
                <SegmentedControl
                  aria-label="Erfahrungsstufe und Informationsdichte"
                  value={state.profile.experienceLevel || "Mittel"}
                  onValueChange={(v) => onUpdateProfile({ experienceLevel: v as Difficulty })}
                  items={[
                    { value: "Einsteiger", label: "Einsteiger" },
                    { value: "Mittel", label: "Fortgeschritten" },
                    { value: "Fortgeschritten", label: "Experte" },
                  ]}
                />
                <p className="mt-1.5 text-[11px] text-[var(--form-ink-tertiary)]">
                  {state.profile.experienceLevel === "Einsteiger"
                    ? "Einsteiger-Modus: Reduzierte Ansichten, nur die wichtigsten Optionen, Fokus auf Konstanz."
                    : state.profile.experienceLevel === "Fortgeschritten"
                      ? "Experten-Modus: Volle Konfiguration, Biomechanik und Metriken ohne Umwege direkt sichtbar."
                      : "Standard-Modus: Ausgewogene Informationsmenge mit Details bei Bedarf auf Klick."}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pref-protein" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Eigenes Proteinziel (g/Tag)
                  </label>
                  <input
                    id="pref-protein"
                    type="number"
                    min={0}
                    max={500}
                    value={state.profile.proteinGoalGrams}
                    onChange={(e) => onUpdateProfile({ proteinGoalGrams: Math.max(0, Math.min(500, Number(e.target.value) || 0)) })}
                    className="form-input w-full px-3 tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="pref-water" className="mb-1 block text-xs text-[var(--form-ink-secondary)]">
                    Eigenes Trinkziel (ml/Tag)
                  </label>
                  <input
                    id="pref-water"
                    type="number"
                    min={0}
                    max={10000}
                    step={100}
                    value={state.profile.hydrationGoalMl}
                    onChange={(e) => onUpdateProfile({ hydrationGoalMl: Math.max(0, Math.min(10000, Number(e.target.value) || 0)) })}
                    className="form-input w-full px-3 tabular-nums"
                  />
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-[var(--form-ink-primary)]">
                    PR-Sprachglückwünsche
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--form-ink-secondary)]">
                    Coach gratuliert dir per Sprache ausschließlich bei neuen persönlichen Bestleistungen.
                  </p>
                </div>
                <Switch
                  checked={state.profile.prCelebrationsEnabled !== false}
                  onCheckedChange={(v: boolean) => onUpdateProfile({ prCelebrationsEnabled: v })}
                  aria-label="PR-Sprachglückwünsche aktivieren"
                >
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch>
              </div>
              {onOpenWalkthrough && (
                <>
                  <Separator />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--form-ink-primary)]">
                        Körperdaten & Trainingsprofil
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--form-ink-secondary)]">
                        {[
                          state.profile.age ? `${state.profile.age} J.` : null,
                          state.profile.weightKg ? `${state.profile.weightKg} kg` : null,
                          state.profile.heightCm ? `${state.profile.heightCm} cm` : null,
                          state.profile.daysPerWeek ? `${state.profile.daysPerWeek}×/Woche` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Noch nicht ausgefüllt – für präzisere KI-Trainingspläne"}
                      </p>
                    </div>
                    <Button variant="bordered" size="sm" onClick={onOpenWalkthrough}>
                      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                      Walkthrough anpassen
                    </Button>
                  </div>
                </>
              )}
            </div>
          </Card>

          {/* PWA Installation */}
          <Card style={{ padding: "20px" }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-base font-semibold">
                  <Smartphone className="h-4 w-4 text-[var(--form-accent)]" aria-hidden="true" />
                  Als App auf dem iPhone nutzen
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--form-ink-secondary)]">
                  In Safari öffnen → Teilen-Symbol → „Zum Home-Bildschirm“. Danach startet FORM im Vollbild-Standalone-Modus.
                </p>
              </div>
              {!isInstalled && isInstallable && (
                <Button size="sm" variant="prominent" onClick={() => void install()}>
                  Installieren
                </Button>
              )}
              {!isInstalled && !isInstallable && isIOS && (
                <Button size="sm" variant="bordered" onClick={() => setShowIOSGuide((v) => !v)}>
                  Anleitung
                </Button>
              )}
            </div>
            {showIOSGuide && (
              <div className="mt-3 rounded-xl bg-[var(--form-surface-2)] p-3 text-xs text-[var(--form-ink-secondary)]">
                1. Tippe unten in Safari auf <strong>Teilen</strong>.<br />
                2. Scrolle und wähle <strong>Zum Home-Bildschirm</strong>.<br />
                3. Bestätige oben rechts mit <strong>Hinzufügen</strong>.
              </div>
            )}
          </Card>

          {/* Privacy & Account Actions */}
          <Card style={{ padding: "20px" }}>
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-base font-semibold">
                <Shield className="h-4 w-4 text-[var(--form-accent)]" aria-hidden="true" />
                Datenschutz & Konto
              </div>
              <div className="divide-y divide-[var(--form-border)] text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <span>Minimalen Trainingskontext für KI erlauben</span>
                  <Switch
                    checked={state.profile.privacy.allowAiContext}
                    onCheckedChange={(v: boolean) => onUpdatePrivacy({ allowAiContext: v })}
                    aria-label="KI-Kontext erlauben"
                  >
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span>KI-Chatverlauf speichern (Opt-in)</span>
                  <Switch
                    checked={state.profile.privacy.saveChatHistory}
                    onCheckedChange={(v: boolean) => onUpdatePrivacy({ saveChatHistory: v })}
                    aria-label="Chatverlauf speichern"
                  >
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button variant="bordered" onClick={onExportData}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Daten exportieren (JSON)
                </Button>
                <Button variant="bordered" onClick={onSignOut}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {isDemo ? "Demo beenden" : "Abmelden"}
                </Button>
                <Button variant="borderless" destructive onClick={onDeleteAccount}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {isDemo ? "Demo zurücksetzen" : "Kontodaten löschen"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
