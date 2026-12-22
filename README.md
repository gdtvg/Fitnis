# FORM — Persönliche Fitness-PWA

Private, mobile-first Fitness-, Trainings- und Progress-Web-App (React + TypeScript + Lenso UI + StyleX + Tailwind CSS für die zwei integrierten 21st.dev-Komponenten).

## Enthalten
- **Designsystem**: `@lenso/ui` (0.12.1) + `@lenso/tokens` (0.12.1, `Apache-2.0 AND MIT`) als primäres Apple-inspiriertes UI-System mit Dark/Light/System-Theme. Kein Glass UI / glasscn / EditPacks.
- **21st.dev-Komponenten**: `src/components/ui/hero-1.tsx` (Welcome/Onboarding) und `src/components/ui/aquarium-prompt.tsx` (interaktives Eingabefeld im echten Gemini-KI-Coach mit Energiespar-Umschalter und `prefers-reduced-motion`).
- **Sicherheit & Datenbank**: Firebase Authentication + Cloud Firestore mit deny-by-default Security Rules (`firestore.rules`), geprüft mit `@firebase/eslint-plugin-security-rules`. Schema-Referenz in `firebase-blueprint.json`, Sicherheitsvorgaben in `security_spec.md`.
- **Serverseitige KI (`server.ts`)**: Gemini API (`gemini-helium`, `gemini-3.5-transcribe`, `gemini-3.8-flash-lite-tts`) läuft ausschließlich über Express-API-Routen (`/api/gemini/*`). Es gelangen keine API-Schlüssel in den Browser.

## Lokale Einrichtung & Tests
1. Abhängigkeiten installieren: `npm install`
2. Umgebungsvariablen in `.env` bzw. in AI Studio unter **Settings > Secrets** setzen:
   - `GEMINI_API_KEY` (serverseitig, niemals mit `VITE_` Präfix)
3. Starten: `npm run dev` (Express + Vite Middleware auf Port 3000)
4. Unit-Tests: `npx --yes tsx --test src/lib/fitness-math.test.ts`
5. Build & Typecheck: `npm run lint && npm run build`

## Externe Einrichtungsschritte
- **Firebase Authentication**: Google-Anmeldung wird durch das Provisioning vorbereitet. Falls **E-Mail/Passwort** genutzt werden soll, in der Firebase Console unter *Authentication → Sign-in method* aktivieren.
- **Gemini API**: `GEMINI_API_KEY` serverseitig unter *Settings > Secrets* hinterlegen, damit KI-Chat, Transkription, Sprachausgabe und Trainingsauswertung aktiv sind.
- **Firestore-Regeln**: Vor breiter Nutzung `firestore.rules` im eigenen Projekt prüfen und bei Änderungen erneut deployen.

## iPhone-Installation (PWA)
1. App in **Safari** öffnen.
2. Auf **Teilen** tippen.
3. **Zum Home-Bildschirm** wählen und bestätigen.

## Lizenz- & Drittanbieter-Hinweise
- `@lenso/ui` / `@lenso/tokens`: Apache-2.0 / MIT (siehe `node_modules/@lenso/tokens/dist/THIRD_PARTY_NOTICES.md`).
- Icons: `lucide-react` (ISC).
