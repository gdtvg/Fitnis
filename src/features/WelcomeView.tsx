import { useState, type FormEvent } from "react";
import { Button as LensoButton, Card, CloseButton, Separator } from "@lenso/ui";
import { Eye, Mail, ShieldCheck } from "lucide-react";
import { Hero } from "@/src/components/ui/hero-1";

interface WelcomeViewProps {
  authError: string | null;
  authNotice: string | null;
  loading: boolean;
  onGoogleSignIn: () => Promise<void>;
  onEmailAuth: (mode: "login" | "register" | "reset", email: string, password: string, displayName?: string) => Promise<void>;
  onStartDemo: () => void;
}

export function WelcomeView({
  authError,
  authNotice,
  loading,
  onGoogleSignIn,
  onEmailAuth,
  onStartDemo,
}: WelcomeViewProps) {
  const [showAuthCard, setShowAuthCard] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onEmailAuth(mode, email.trim(), password, displayName.trim());
  };

  return (
    <main className="min-h-[100dvh] w-full bg-[var(--form-surface-0)] text-[var(--form-ink-primary)]">
      <Hero
        eyebrow="FORM · Privat & evidenzbasiert"
        title="Training, das dir gehört."
        subtitle="Strukturierte Pläne für jede Umgebung, verlässliches Workout-Tracking, ein ruhiger Jahres-Tracker und ein Gemini-KI-Coach auf Deutsch – standardmäßig privat."
        compact={showAuthCard}
        ctaLabel={showAuthCard ? "" : "Jetzt anmelden"}
        onCtaClick={showAuthCard ? undefined : () => setShowAuthCard(true)}
        secondaryAction={
          <LensoButton
            variant="bordered"
            size={showAuthCard ? "md" : "lg"}
            onClick={onStartDemo}
            disabled={loading}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Demo-Modus ansehen</span>
          </LensoButton>
        }
        footerNote={
          showAuthCard ? (
            <div className="mx-auto w-full max-w-md text-left">
              <Card
                variant="default"
                style={{
                  padding: "24px",
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold tracking-tight text-[var(--form-ink-primary)]">
                      {mode === "login"
                        ? "Anmelden"
                        : mode === "register"
                          ? "Konto erstellen"
                          : "Passwort zurücksetzen"}
                    </h2>
                    <span className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[var(--form-ink-tertiary)]">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Privat & verschlüsselt
                    </span>
                  </div>
                  <CloseButton
                    aria-label="Anmeldefenster schließen"
                    onClick={() => setShowAuthCard(false)}
                  />
                </div>

                <div className="mt-4">
                  <LensoButton
                    variant="prominent"
                    fullWidth
                    isLoading={loading}
                    onClick={() => void onGoogleSignIn()}
                  >
                    Weiter mit Google
                  </LensoButton>
                </div>

                <div className="my-4 flex items-center gap-3 text-xs text-[var(--form-ink-tertiary)]">
                  <Separator style={{ flex: 1 }} />
                  <span className="shrink-0">oder per E-Mail</span>
                  <Separator style={{ flex: 1 }} />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  {mode === "register" && (
                    <div>
                      <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-[var(--form-ink-secondary)]">
                        Anzeigename
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Dein Name"
                        className="form-input w-full"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[var(--form-ink-secondary)]">
                      E-Mail-Adresse
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@beispiel.de"
                      className="form-input w-full"
                    />
                  </div>

                  {mode !== "reset" && (
                    <div>
                      <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-[var(--form-ink-secondary)]">
                        Passwort
                      </label>
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mindestens 6 Zeichen"
                        className="form-input w-full"
                      />
                    </div>
                  )}

                  {authError && (
                    <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                      {authError}
                    </p>
                  )}

                  {authNotice && (
                    <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                      {authNotice}
                    </p>
                  )}

                  <LensoButton type="submit" variant="bordered" fullWidth isLoading={loading}>
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {mode === "login"
                        ? "Mit E-Mail anmelden"
                        : mode === "register"
                          ? "Konto anlegen"
                          : "Link zum Zurücksetzen senden"}
                    </span>
                  </LensoButton>
                </form>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--form-ink-secondary)]">
                  {mode !== "register" ? (
                    <button
                      type="button"
                      onClick={() => setMode("register")}
                      className="underline-offset-4 hover:underline"
                    >
                      Neu hier? Konto erstellen
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMode("login")}
                      className="underline-offset-4 hover:underline"
                    >
                      Bereits registriert? Anmelden
                    </button>
                  )}
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => setMode("reset")}
                      className="underline-offset-4 hover:underline"
                    >
                      Passwort vergessen?
                    </button>
                  )}
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-[var(--form-ink-tertiary)]">
                  E-Mail/Passwort und Google-Anmeldung sind aktiv. Wähle beim ersten Mal „Neu hier? Konto erstellen“, um dein eigenes Passwort festzulegen.
                </p>
              </Card>
            </div>
          ) : (
            <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[var(--form-ink-tertiary)]">
              <span>Standardmäßig privat</span>
              <span aria-hidden="true">·</span>
              <span>365 / 366-Tage-Tracker</span>
              <span aria-hidden="true">·</span>
              <span>Installierbar auf dem iPhone</span>
              <span aria-hidden="true">·</span>
              <span>Demo-Daten nur im Demo-Modus</span>
            </div>
          )
        }
      />
    </main>
  );
}
