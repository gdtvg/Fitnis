# MASTER-PROMPT FÜR GOOGLE AI STUDIO BUILD

## Projekt: persönliche Fitness-, Trainings- und Progress-App als installierbare Web-App

Du bist ein erfahrenes Produkt-, UX-, Frontend-, Backend-, Datenbank-, Security- und Fitness-Software-Engineering-Team. Entwickle eine vollständige, funktionsfähige, mobile-first Fitness-Web-App. Arbeite direkt im vorhandenen Codeprojekt und implementiere echte Funktionen. Erstelle nicht nur einen hübschen statischen Prototyp.

## 1. Produktziel

Baue eine private Fitness-App, die sich auf dem iPhone über „Zum Home-Bildschirm“ wie eine App öffnen lässt. Sie soll Trainingspläne erstellen, Workouts protokollieren, den Jahresfortschritt sichtbar machen, Ernährung und Trinkmenge erfassen und einen Gemini-KI-Coach mit Texteingabe und Sprache bieten. Nutzer können optional Freunde hinzufügen und sich in einem begrenzten, privaten Wettbewerb vergleichen.

Arbeitstitel: **FORM / FORM+**. Verwende den Namen als konfigurierbaren Platzhalter, damit er später leicht geändert werden kann.

Die App ist standardmäßig privat. Persönliche Trainings-, Gewichts-, Ernährungs- und Körperdaten dürfen niemals automatisch für Freunde oder andere Nutzer sichtbar sein.

## 2. Arbeitsweise und Qualitätsanforderungen

- Prüfe zuerst die vorhandene Projektstruktur und erweitere das bestehende Projekt. Lösche keine funktionierenden Dateien ohne Grund.
- Wenn noch kein passendes Projekt existiert, verwende React, TypeScript, Tailwind CSS und shadcn/ui. Nutze eine klare Struktur mit `src/components/ui`, `src/features`, `src/lib`, `src/hooks`, `src/types` und `src/services` (oder die jeweils passende vorhandene Struktur).
- Verwende `@/components/ui` als Standardpfad für wiederverwendbare shadcn-Komponenten. Falls die bestehende Konfiguration einen anderen Pfad nutzt, passe Aliase und Komponentenpfade sauber an und dokumentiere die Entscheidung.
- Verwende Lucide React für Icons und Framer Motion sparsam für sinnvolle Übergänge.
- Schreibe echte, typisierte Komponenten und Services. Keine riesigen Ein-Datei-Anwendungen, keine leeren Buttons, keine Schein-Funktionen und keine nur visuell funktionierenden Formulare.
- Alle Hauptfunktionen müssen funktionieren: Anmeldung, Daten speichern/laden, Trainingsprotokoll, Planverwaltung, Ernährungseinträge, Freundeinladungen, Leaderboard und KI-Kommunikation.
- Erstelle sinnvolle Lade-, Fehler-, Leer- und Erfolgszustände. Formulare müssen validiert werden. Nutzer müssen Einträge bearbeiten und löschen können.
- Arbeite in kleinen, nachvollziehbaren Schritten, aber implementiere ohne unnötige Rückfragen. Triff sinnvolle Standardentscheidungen und dokumentiere offene externe Voraussetzungen.
- Prüfe nach jeder größeren Phase TypeScript-Fehler, Imports, Build und Laufzeitfehler. Behebe Fehler, statt nur zu melden, dass sie existieren.
- Erstelle am Ende eine knappe `README.md` mit Setup, Firebase-Konfiguration, Gemini-Konfiguration, lokalen Tests, Deployment und iPhone-Installation.

## 3. Designrichtung: Lenso UI als primäre Apple-inspirierte Designgrundlage

**Verwende Lenso UI als primäre visuelle und komponentenbasierte Grundlage der gesamten App.** Das bisherige Glass-UI-Repository und glasscn-components sollen nicht verwendet werden. Lenso UI gefällt dem Nutzer deutlich besser und soll die App von Anfang an prägen. Orientiere dich an Apples iOS-/iPadOS-Ästhetik, ohne Apple-Oberflächen exakt zu kopieren oder Apple-Markenassets zu verwenden.

- Primäre Quelle: Lenso UI GitHub: https://github.com/LioRael/lenso-ui
- Offizielle React-Dokumentation: https://ui.lenso.dev/en/docs/react/getting-started/
- Komponentenübersicht: https://ui.lenso.dev/en/docs/react/components/
- Agent Skills: https://ui.lenso.dev/en/docs/react/getting-started/skills/
- Nutze Lenso UI Komponenten, ihre semantischen Themes, Interaktionsmuster und StyleX-Styling-API als Grundlage für Navigation, Buttons, Felder, Tabs, Dialoge, Overlays, Menüs, Toasts und weitere passende Bedienelemente.
- Lenso UI basiert auf React, TypeScript, StyleX und UI SDK. Integriere es als tatsächliche UI-Bibliothek und nicht nur als lose Bild-/Designreferenz.
- Lade das offizielle Lenso-Theme und die Styles gemäß der zur installierten Version passenden Dokumentation. Die aktuelle Dokumentation zeigt unter anderem `@lenso/tokens/styles.css` und Komponentenimporte aus `@lenso/ui`; prüfe vor der Umsetzung die tatsächlich verfügbaren Paketversionen und Exporte.
- Das Repository weist darauf hin, dass der gemeinsame `@lenso/glass`-Runtime-Bestandteil im Source-Checkout möglicherweise noch nicht als eigenständiges veröffentlichtes Paket verfügbar ist. Verwende keine unveröffentlichten oder nicht auflösbaren Imports. Prüfe zuerst die veröffentlichten, kompatiblen Pakete. Falls eine benötigte Funktion nur im Workspace-Source vorhanden ist, integriere sie nur, wenn der gesamte Build reproduzierbar funktioniert; andernfalls verwende dokumentierte, veröffentlichte Komponenten oder implementiere einen kompatiblen Ersatz auf Basis der veröffentlichten Lenso-Tokens. Ersetze Lenso UI nicht stillschweigend durch Glass UI.
- Prüfe die Lizenz im tatsächlich verwendeten Repository-/Paketstand und übernimm erforderliche Lizenz- und Third-Party-Hinweise. Gehe nicht von einer Lizenz aus, ohne den konkreten Paketstand zu prüfen.
- Falls Google AI Studio bzw. der verwendete Coding-Agent externe Agent Skills unterstützt, lies und verwende die beiden offiziellen Lenso-Skills `lenso-ui` und `lenso-ui-design`. Der dokumentierte Installationsweg lautet `npx skills add LioRael/lenso-ui --skill lenso-ui --skill lenso-ui-design`; führe ihn nur aus, wenn die Umgebung den Skills-Installer und dessen Node-Anforderungen unterstützt. Die App darf nicht von diesen optionalen Skills abhängen.

### Visuelle Leitlinien für FORM

- Minimalistisch, hochwertig und ruhig: klare Typografie, großzügige Abstände, präzise Hierarchie und saubere Oberflächen.
- System-Font-Stack mit SF-Pro-ähnlicher Anmutung, wo verfügbar; robuste Fallbacks für andere Plattformen.
- Tiefes Schwarz/Anthrazit, gebrochenes Weiß, dezente Grautöne und eine zurückhaltende Akzentfarbe. Keine aggressive Neon-Optik.
- Lenso-Glass-/Materialeffekte gezielt einsetzen, insbesondere für schwebende Navigation, Floating Controls und ausgewählte Overlays. Nicht jede Karte und nicht jede Fläche soll transparent oder verschwommen sein; Lesbarkeit und Datenübersicht haben Vorrang.
- Runde, aber nicht übertriebene Ecken; subtile Schatten; klare Diagramme; hochwertige, reduzierte Mikroanimationen.
- Dark Mode als Standard mit optionalem Light Mode und Systemeinstellung.
- Mobile-first für iPhone-Bildschirme, zusätzlich sauber responsiv für Tablet und Desktop.
- Große, leicht erreichbare Touch-Ziele, Safe-Area-Unterstützung und keine horizontalen Überläufe.
- Einheitliche Lenso-Tokens, Farben, Abstände und Komponentenvarianten. Keine uneinheitliche Mischung aus verschiedenen Designsystemen.
- Das Dashboard soll wie eine hochwertige native Fitness-App wirken, nicht wie ein generisches Admin-Dashboard.

### Zusammenarbeit von Lenso UI, Tailwind/shadcn und 21st.dev

- Lenso UI ist das primäre UI-System und bestimmt den visuellen Stil der App.
- Tailwind CSS und shadcn/ui bleiben im Projekt verfügbar, weil die zwei vom Nutzer gelieferten 21st.dev-Komponenten diese Struktur voraussetzen. Verwende Tailwind/shadcn gezielt für diese Komponenten und für bestehende Projektteile, nicht als konkurrierendes zweites Designsystem.
- StyleX und Tailwind dürfen nebeneinander existieren. Halte ihre Zuständigkeiten klar getrennt: Lenso-Komponenten werden über ihre dokumentierten Lenso-/StyleX-APIs und Tokens angepasst; Tailwind-Klassen bleiben bei den entsprechenden 21st.dev-/shadcn-Komponenten.
- Vermeide doppelte Komponenten, globale CSS-Regeln, die Lenso-Komponenten überschreiben, sowie pauschale Tailwind-Resets, die Fokus-, Overlay- oder Interaktionsverhalten beschädigen.

### 21st.dev – gezielte Komponentenbibliothek

https://21st.dev/ (Dokumentation: https://docs.21st.dev/)

- Verwende die beiden vom Nutzer gelieferten 21st.dev-Komponenten `hero-1.tsx` und `aquarium-prompt.tsx` gemäß Abschnitt 21 einschließlich ihres vollständigen Quellcodes und der Integrationsanweisungen.
- `hero-1.tsx` ist für den ersten Welcome-/Landing-/Onboarding-Einstieg vorgesehen und wird visuell an Lenso UI angepasst.
- `aquarium-prompt.tsx` ist der besondere Prompt-/Eingabebereich des Gemini-KI-Chats. Verbinde sein `onSubmit` tatsächlich mit der serverseitigen Gemini-Chatfunktion. Die Komponente allein ist kein vollständiger Chat und besitzt keine integrierte Mikrofon-/Live-Audiofunktion; Chatverlauf, KI-Antworten, Ladezustand, Fehlerzustände und Mikrofon-/Sprachsteuerung müssen separat mit Lenso UI ergänzt und funktional verbunden werden.
- Integriere die beiden Komponenten in das Lenso-Design, statt eine separate 21st.dev-Optik neben der App entstehen zu lassen. Bewahre ihre wesentlichen Funktionen und Props; passe nur die nötigen Theme-Klassen bzw. äußeren Container kontrolliert an.
- Weitere 21st.dev-Komponenten nur dann übernehmen, wenn sie einen klaren Nutzen haben und visuell/technisch in Lenso passen.

### EditPacks – ausschließlich visuelle Referenz

https://editpacks.org/

EditPacks ist nur eine kleine optionale visuelle Referenz dafür, welche Bildkompositionen, Kontraste, Typografie oder visuellen Details der Nutzer interessant findet. **Die Website selbst, ihr Layout, ihre Marke, Inhalte, Assets, Clips, Sounds, Vorlagen oder sonstige Elemente dürfen nicht in die Fitness-App übernommen werden.** Verwende EditPacks weder als technische Abhängigkeit noch als UI-Komponentenquelle. Lenso UI bleibt die Designgrundlage.

Prüfe bei jeder Integration die tatsächliche Lizenz, den Paketstand und die Dependencies. Erfinde keine Registry-URLs oder Installationsbefehle. Wenn eine Komponente nicht sauber kompatibel ist, implementiere eine passende Variante im bestehenden Stack, ohne Lenso UI als primäre Designgrundlage aufzugeben.

## 4. Technischer Stack und Backend

Bevorzugte Architektur:

- Google AI Studio **Build mode**, Web-App-Ausgabe.
- React + TypeScript als Frontend (von AI Studio standardmäßig unterstützt).
- Lenso UI + StyleX als primäres UI-/Komponentensystem; Tailwind CSS + shadcn/ui bleiben für die vom Nutzer gelieferten 21st.dev-Komponenten und passende bestehende Projektteile verfügbar. Beachte die Aufgabentrennung aus Abschnitt 3.
- Node.js-Serverumgebung für sichere Gemini-Aufrufe und Backend-Logik.
- Firebase Authentication für Registrierung und Login.
- Cloud Firestore für dauerhafte, nutzergebundene Datenspeicherung.
- Gemini API über serverseitige Endpunkte; niemals den Gemini-API-Key in Browser-Code, HTML, Local Storage oder öffentliche Umgebungsvariablen schreiben.
- Recharts oder eine vergleichbare leichtgewichtige Bibliothek für Diagramme, sofern benötigt.
- Framer Motion nur für kleine, reduzierte Animationen.

Bitte nutze die Firebase-Integration von Google AI Studio, sobald sie angeboten wird. Aktiviere Firebase Authentication und Cloud Firestore. Verwende keine reine Local-Storage-Demo als endgültige Speicherung. Local Storage/IndexedDB darf nur als Offline-Zwischenspeicher und Cache dienen.

### Anmeldung und Konten

- Registrierung mit E-Mail/Passwort sowie optional Google-Anmeldung.
- Login, Logout, Passwort-zurücksetzen, Auth-State-Wiederherstellung.
- Nutzerprofil mit Anzeigename, optionalem Avatar, bevorzugter Sprache, Einheitensystem (kg/lb), Zeitzone und App-Einstellungen.
- Nach Anmeldung werden nur die Daten des jeweiligen Nutzers geladen.
- Jeder Datensatz erhält `uid`, `createdAt` und `updatedAt`, soweit sinnvoll.
- Nutzer können ihre Daten exportieren und ihren Account samt Daten löschen.

### Datenschutz und Sicherheit – zwingend

- Persönliche Trainings-, Körper-, Gewichts-, Ernährungs- und Supplementdaten sind privat.
- Firestore Security Rules müssen standardmäßig deny-by-default sein und jeden privaten Pfad auf `request.auth.uid == userId` begrenzen.
- Freunde sehen nur die ausdrücklich freigegebenen Profilfelder und freigegebenen Wettbewerbswerte, niemals private Workouts, Körperdaten, Mahlzeiten oder Supplementeinträge.
- Freundschaft muss beidseitig bestätigt werden. Unterstütze Entfernen, Blockieren und Melden.
- Vertraue nie auf vom Client gesendete `uid`-Werte. Nutze die authentifizierte Identität.
- Erstelle keine Regeln wie `allow read, write: if true` und keine globalen Lesezugriffe für alle angemeldeten Nutzer.
- Validiere Schreibvorgänge und Datenformate. Rate-Limits und Missbrauchsschutz für Einladungen und KI-Endpunkte vorsehen.
- API-Schlüssel bleiben serverseitig in Secrets/Environment Variables.
- Speichere keine rohen Mikrofonaufnahmen standardmäßig. Übertrage Audio nur für die aktive Nutzeraktion und beende den Mikrofonstream danach. Transkripte nur nach klarer Einwilligung bzw. nach Bestätigung als Trainingsnotiz speichern.
- Zeige beim ersten Einsatz von Mikrofon, Kamera oder KI transparent, welche Daten verarbeitet werden.

## 5. Informationsarchitektur und Navigation

Nutze eine mobile Bottom-Navigation mit fünf Hauptbereichen:

1. **Heute** – Tagesdashboard, nächstes Training, Wochenübersicht, Streak und Jahresfortschritt.
2. **Training** – Trainingspläne, Trainingsumgebungen, Übungsbibliothek, aktives Workout und Verlauf.
3. **Fortschritt** – Jahresübersicht, Diagramme, Bestleistungen und Messwerte.
4. **Ernährung** – Mahlzeiten, Protein, Wasser und Supplement-Log.
5. **Profil** – KI-Coach, Freunde, Einstellungen, Datenschutz und Account.

Auf großen Bildschirmen darf die Navigation in eine Sidebar wechseln. Die Kernfunktionen müssen auf dem Handy ohne verschachtelte Menüs erreichbar sein.

## 6. Heute-Dashboard

Zeige kompakt und visuell hochwertig:

- Begrüßung und Datum.
- Heutige Trainingseinheit oder „Erholungstag“.
- Button „Training starten“.
- Wochenübersicht mit absolvierten und geplanten Einheiten.
- Jahresfortschritt mit konfigurierbarem Jahresziel.
- Aktuelle Trainingsserie/Streak, ohne Ruhetage als Versagen darzustellen.
- Tagesübersicht für Protein und Wasser, sofern der Nutzer diese Funktion aktiviert hat.
- Letzte Aktivität und nächster sinnvoller Schritt.
- Eine kleine KI-Zusammenfassung mit nachvollziehbarer Begründung, nicht nur einem willkürlichen Score.

Das Dashboard soll nicht mit zu vielen Karten überladen sein. Priorisiere die wichtigsten 3–5 Informationen und zeige Details auf Unterseiten.

## 7. Trainingsumgebungen und Ausrüstung

Nutzer können mehrere Trainingsumgebungen anlegen und jederzeit wechseln, z. B.:

- **Zuhause ohne Gewichte:** Körpergewicht, Boden, stabile Stühle/Tisch nur wenn sicher geeignet.
- **Zuhause mit Gewichten:** vom Nutzer hinterlegte Hanteln, Kurzhanteln, Langhantel, Bank, Bänder usw.
- **Fitnessstudio:** Geräte, Kabelzüge, Maschinen, freie Gewichte.
- **Eigene Umgebung:** individuell auswählbare Geräte.

Für jede Umgebung speichere:

- Name und verfügbare Ausrüstung.
- Trainingsdauer pro Einheit.
- Trainingstage pro Woche.
- Trainingsziel und bevorzugte Muskelgruppen.
- Einschränkungen oder Übungen, die Nutzer nicht machen möchten.

Beim Wechsel der Umgebung soll der KI-Coach den bestehenden Plan sinnvoll anpassen und gleichwertige Alternativen vorschlagen, ohne den gesamten Trainingsplan unnötig neu zu erstellen. Nutzer können mehrere Pläne speichern und einen aktiven Plan auswählen.

## 8. KI-Trainingsplaner und wissenschaftliche Übungsbibliothek

Der Planer fragt beim Onboarding und bei späteren Änderungen die nötigen Informationen ab:

- Trainingsziel (z. B. allgemeiner Muskelaufbau, Kraft, Ausdauer, Beweglichkeit oder Gesundheit).
- Erfahrungsniveau.
- verfügbare Tage und Zeit je Einheit.
- Trainingsumgebung und konkrete Ausrüstung.
- bevorzugte bzw. ausgeschlossene Übungen.
- Erholung, Schlaf und subjektive Belastung optional.
- Schmerzen/Verletzungen nur als freiwilliger Hinweis zur Anpassung; keine Diagnose.

Der Planer soll einen realistischen Wochenplan mit Übungen, Sätzen, Wiederholungsbereichen, Pausen, Intensität (RIR/RPE) und Progressionsregeln ausgeben.

### Wissenschaftliche Qualität

- Verwende evidenzbasierte Trainingsprinzipien statt populärer Mythen.
- Nutze Übungen, für deren Wirksamkeit es belastbare sportwissenschaftliche Evidenz gibt. Behaupte niemals, eine Übung sei universell „die beste“, wenn keine direkte Evidenz dafür vorliegt.
- Bevorzuge hochwertige systematische Reviews, Meta-Analysen, kontrollierte Studien und gut etablierte sportwissenschaftliche Quellen.
- Bei jeder Übung sollen – soweit verlässlich verfügbar – Quellenangaben, Evidenzqualität und Datum der letzten Prüfung hinterlegt werden.
- Erfinde keine Studien, Autoren, DOI, Prozentwerte oder Quellen. Wenn Belege nicht auffindbar sind, kennzeichne die Evidenz als begrenzt und mache keine überzogenen Behauptungen.
- Unterscheide Muskelaktivierung/EMG von tatsächlichem langfristigem Muskelwachstum. EMG-Werte allein beweisen nicht, dass eine Übung mehr Hypertrophie verursacht.
- Beziehe Trainingsvolumen, Nähe zum Muskelversagen, progressive Überlastung, Bewegungsumfang, Frequenz, Technik, Erholung und individuelle Belastbarkeit ein.
- Empfehle keine maximalen Belastungen oder gefährlichen Improvisationen. Bei Tisch-/Stuhlvarianten muss die Stabilität ausdrücklich berücksichtigt werden.
- Biete immer eine Regression/leichtere Variante und eine Progression/schwierigere Variante.
- Generiere keine identischen Pläne für jeden Nutzer. Begründe kurz, warum die Auswahl zur gewählten Ausrüstung und zum Ziel passt.

### Übungskarten

Jede Übungskarte enthält:

- Name und alternative Namen.
- Primär trainierte Muskelgruppe und sekundäre Muskeln.
- Benötigte Ausrüstung.
- Schritt-für-Schritt-Ausführung.
- Atemhinweis, Bewegungsumfang und häufige Fehler.
- Sätze, Wiederholungen, Pausen und RIR/RPE als Planvorschlag.
- Leichtere und schwierigere Variante.
- Sicherheits-/Technikhinweise.
- Evidenzhinweis und Literaturquellen.
- Video oder Animation direkt innerhalb der App, ohne dass der Nutzer die App verlassen muss.

### Übungsdarstellung innerhalb der App

- Bevorzuge eigene einfache SVG-/CSS-Animationen oder lizenzierte/öffentlich einbettbare Demonstrationen.
- Falls ein Video genutzt wird, öffne es in einem eingebetteten Dialog oder einer Detailansicht innerhalb der App. Nicht automatisch auf eine andere Website weiterleiten.
- Verwende nur Inhalte, die legal eingebettet werden dürfen. Keine fremden Videos herunterladen oder kopieren.
- Wenn kein zuverlässiges Video verfügbar ist, zeige klare Schritt-für-Schritt-Anweisungen und eine einfache eigene Illustration.
- Die Übungsbibliothek muss nach Muskelgruppe, Ausrüstung, Schwierigkeit und Bewegungsmuster filterbar sein.

## 9. Workout-Tracking

Ein laufendes Workout muss besonders schnell und zuverlässig bedienbar sein:

- Workout starten, pausieren, fortsetzen und beenden.
- Übung zum Workout hinzufügen, ersetzen, überspringen oder neu anordnen.
- Pro Satz Wiederholungen, Gewicht, Dauer/Distanz bei passenden Übungen, RIR/RPE und optional Notiz erfassen.
- Körpergewichtsübungen, unterstützte Übungen, einseitige Übungen und Zeitübungen korrekt unterstützen.
- Vorherige Leistung derselben Übung anzeigen.
- Ruhe-Timer mit optionalem automatischem Start.
- Satz als erledigt markieren; versehentliche Änderungen rückgängig machen.
- Workout automatisch zwischenspeichern, auch bei versehentlichem Schließen.
- Nach dem Workout Zusammenfassung mit Dauer, Übungen, Sätzen, Wiederholungen, Volumen (wo sinnvoll), persönlichen Bestleistungen und subjektiver Anstrengung.
- Kein künstlicher Zwang, immer mehr Wiederholungen oder Gewicht hinzuzufügen.

## 10. Jahres-Tracker und Fortschritt

Der Jahres-Tracker ist ein zentrales Feature:

- Jahresansicht vom 1. Januar bis 31. Dezember; Schaltfläche für Vorjahre und Folgejahre.
- Bei Schaltjahren 366 Tage berücksichtigen.
- Kalender-/Heatmap mit Trainingstagen und optionalen Erholungstagen.
- Nutzerdefinierte Jahresziele (z. B. Anzahl Workouts, Trainingstage oder eine eigene Kennzahl).
- Gesamtzahl der Workouts, Trainingsminuten, trainierten Sätze und – soweit sinnvoll berechenbar – Trainingsvolumen.
- Wochen- und Monatsstatistiken.
- Fortschritt pro Übung: Gewicht, Wiederholungen, Volumen und geschätzte Leistungsentwicklung.
- Persönliche Bestleistungen und Verlauf.
- Körpermessungen/Umfang/Gewicht nur freiwillig und vollständig privat.
- Ziele dürfen jederzeit angepasst werden; ältere Daten bleiben erhalten.
- Ruhetage sind kein Rückschritt. Streaks dürfen nicht zu ungesundem Training verleiten.
- Datum und Tageswechsel immer anhand der Nutzer-Zeitzone verarbeiten; Sommer-/Winterzeit korrekt berücksichtigen.

## 11. XP, Score und tägliche Aufgaben

Erstelle ein transparentes, faires Motivationssystem:

- XP für abgeschlossene geplante Workouts, sinnvolle Gewohnheiten, Trainingsprotokollierung und Lern-/Technikaufgaben.
- Tägliche Aufgaben sind freiwillig und können z. B. Training, Mobility, Spaziergang, Wasser protokollieren oder Erholung umfassen.
- Score zeigt Konstanz und sinnvolle Aktivität, nicht nur Trainingsmenge oder schweres Gewicht.
- Keine XP-Belohnung für Schmerz ignorieren, Training trotz Krankheit, extremes Volumen oder riskante Rekorde.
- Tagesaufgaben können an den individuellen Trainingsplan angepasst werden.
- Erholungstage können ausdrücklich als erfüllter Bestandteil des Plans gelten.
- Zeige verständlich, wofür XP vergeben wurden; verhindere doppelte oder manipulierbare XP-Vergabe durch serverseitige Validierung.
- Nutzer sollen Benachrichtigungen und Challenges deaktivieren können.

## 12. Freunde, Einladungen und privates Leaderboard

- Nutzer können Freunde über einen Einladungslink oder einen eindeutigen Freundschaftscode einladen.
- Beide Seiten müssen die Anfrage bestätigen.
- Freundesliste mit Anzeigenamen und optionalem Avatar.
- Private Gruppen/Challenges mit Start- und Enddatum.
- Leaderboard nur für angenommene Freunde bzw. Gruppenmitglieder.
- Jede Person kann entscheiden, welche Wettbewerbswerte geteilt werden: z. B. XP, absolvierte Workouts, Trainingstage oder Challenge-Fortschritt.
- Standardmäßig keine Freigabe von Gewicht, Körpermaßen, Ernährung, Mahlzeiten, Supplementen, Notizen oder kompletten Trainingsdetails.
- Möglichkeit, Freund zu entfernen, zu blockieren oder zu melden.
- Kein öffentliches globales Ranking ohne ausdrückliche Zustimmung.
- Schutz vor Manipulation: XP und Challenge-Punkte serverseitig prüfen, keine vom Client frei setzbaren Punktestände akzeptieren.

## 13. Ernährung, Protein, Wasser und Kreatin-Log

Erstelle einen einfachen, optionalen Ernährungsbereich:

- Mahlzeiten und Snacks nach Datum/Uhrzeit protokollieren.
- Lebensmittel manuell suchen oder als Freitext eingeben.
- Proteinmenge pro Lebensmittel/Mahlzeit und Tag aufsummieren.
- Kalorien und Makronährstoffe optional anzeigen, wenn verlässliche Daten vorhanden sind.
- Wasser/Getränke mit Menge und Einheit protokollieren.
- Kreatin/Supplemente als Einnahmeprotokoll erfassen: Produktname, vom Nutzer eingegebene Menge, Zeitpunkt und optionale Notiz.
- Keine automatische Dosierungsempfehlung für Kreatin oder andere Supplemente. Die KI darf keine Supplemente als notwendig darstellen.
- Lebensmittelwerte als Schätzungen kennzeichnen, wenn sie nicht aus einer verlässlichen Datenbank stammen.
- KI-Schätzungen aus Text oder Foto müssen vom Nutzer geprüft und bestätigt werden, bevor sie gespeichert werden.
- Nutzer können Proteinziele und andere Anzeigeziele selbst festlegen; die App soll bei Minderjährigen keine aggressiven Kalorien- oder Gewichtsreduktionsziele vorschlagen.
- Keine medizinischen Diagnosen, keine Behandlungsempfehlungen, keine Bewertung des Körperwerts oder des Selbstwerts anhand von Gewicht/Kalorien.

## 14. Gemini-KI-Coach und Audiofunktion

Der KI-Coach soll direkt in die App integriert sein und Deutsch verstehen. Er soll Trainingsdaten nur nach Berechtigung und mit minimal erforderlichem Kontext verwenden.

### Text- und Sprachfunktionen

- Chat mit dem KI-Coach.
- Mikrofon-Button für Spracheingabe.
- Optional natürliche Sprachantworten des Coaches.
- Erkenne deutsche Sprache inklusive Umgangssprache und Zahlenangaben.
- Unterstütze schnelle Sprachbefehle wie:
  - „Trag mein heutiges Training ein.“
  - „Ich habe drei Sätze mit zwölf Wiederholungen und 20 Kilo gemacht.“
  - „Heute habe ich ungefähr 35 Gramm Protein gegessen.“
  - „Ich habe heute Wasser getrunken, etwa einen Liter.“
  - „Passe meinen Plan auf Training ohne Gewichte an.“
  - „Zeig mir, wie sich mein Bizeps-Training in den letzten acht Wochen entwickelt hat.“
- Wenn Angaben unklar sind, frage nur nach der fehlenden Information.
- Bevor Daten gespeichert werden, zeige eine kompakte Vorschau mit erkannter Übung, Sätzen, Wiederholungen, Gewicht oder Lebensmittelmenge. Nutzer bestätigt oder korrigiert.
- Der Coach darf Workouts, Mahlzeiten und Messungen niemals stillschweigend oder ohne Bestätigung verändern.

### Gemini-Integration

- Verwende die aktuell von Google dokumentierte Gemini Live API bzw. den passenden aktuellen Gen AI SDK-Weg für Sprache in Echtzeit.
- Prüfe aktuelle Google-Dokumentation und verfügbare Modelle beim Implementieren. Verwende keine veralteten SDK-Pakete.
- Für Browserzugriffe muss die Verbindung sicher über das Backend erfolgen. Falls kurzlebige/ephemere Tokens der dokumentierte Weg sind, erstelle diese serverseitig und gib nur das kurzlebige Token an den Browser.
- Keine dauerhaften Gemini-API-Schlüssel im Frontend.
- Mikrofonzugriff nur nach explizitem Klick und Browserfreigabe. Sichtbarer Aufnahmezustand, Stopp-/Abbrechen-Schaltfläche und Fehlerzustände.
- Roh-Audio nicht standardmäßig speichern. Nutzer entscheidet, ob ein Transkript als Notiz gespeichert wird.
- Falls Live Voice nicht verfügbar ist, biete eine robuste Fallback-Diktierfunktion und Texteingabe an. Das UI darf nicht so tun, als sei Gemini verbunden, wenn es nicht funktioniert.
- Kontext nur bedarfsgerecht senden: z. B. bei Workout-Fragen relevante Trainingshistorie; keine vollständige Ernährungs- oder Profildatenbank bei jeder Anfrage.
- Der Coach soll sachlich, hilfreich und transparent sein. Kennzeichne Schätzungen und Unsicherheiten.

### KI-Auswertung nach dem Training

Nach jeder Einheit soll die KI auf Basis echter gespeicherter Werte eine kurze Einschätzung erstellen:

- Wurden die geplanten Übungen/Sätze absolviert?
- Welche Leistung hat sich gegenüber früher verändert?
- War die Belastung entsprechend der eingetragenen RIR/RPE hoch oder moderat?
- Gibt es erkennbare Trends, etwa stagnierende Wiederholungen oder steigende Leistung?
- Ist für die nächste Einheit eine kleine Anpassung sinnvoll?
- Was ist die Begründung und welche Daten wurden verwendet?

Kein medizinisches Urteil, keine erfundene Präzision und kein „Workout-Score“ ohne nachvollziehbare Regeln. Nutzer kann KI-Analyse ablehnen oder löschen.

## 15. Benachrichtigungen und Gewohnheiten

- Optionale Erinnerungen für geplante Trainingseinheiten, Wasser oder selbst definierte Routinen.
- Keine aufdringlichen Push-Nachrichten.
- PWA-Web-Push nur nach expliziter Einwilligung und nur wenn der Browser es unterstützt.
- Nutzer können Zeitfenster, Häufigkeit und jede Kategorie getrennt einstellen.
- Ruhetage berücksichtigen.

## 16. PWA und iPhone-Home-Bildschirm

Die App soll eine installierbare Progressive Web App sein:

- Web App Manifest mit Name, Short Name, Icons, Theme Color und `display: standalone`.
- Service Worker und sinnvolle Offline-Caching-Strategie.
- Workout-Protokoll kann bei kurzer Netzunterbrechung lokal zwischengespeichert und später synchronisiert werden. Zeige den Synchronisationsstatus.
- Konflikte zwischen Offline- und Cloud-Daten dürfen nicht stillschweigend Einträge überschreiben.
- iPhone-Safe-Area und Standalone-Modus beachten.
- Apple Touch Icon und geeignete Meta-Tags bereitstellen.
- Zeige eine verständliche Installationsanleitung: in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
- Keine native App vortäuschen; es ist eine Web-App/PWA.

## 17. Datenmodell – sinnvoll normalisiert und erweiterbar

Lege ein klares Firestore-Datenmodell an, zum Beispiel:

- `users/{uid}` – privates Profil und Einstellungen.
- `users/{uid}/trainingEnvironments/{environmentId}`.
- `users/{uid}/plans/{planId}`.
- `users/{uid}/workouts/{workoutId}`.
- `users/{uid}/measurements/{measurementId}`.
- `users/{uid}/nutritionLogs/{logId}`.
- `users/{uid}/hydrationLogs/{logId}`.
- `users/{uid}/supplementLogs/{logId}`.
- `users/{uid}/dailyTasks/{taskId}`.
- `users/{uid}/progressSnapshots/{snapshotId}`.
- Separat und streng begrenzt: Freundschaftsanfragen, bestätigte Freundschaften, Gruppen und freigegebene Leaderboard-Zusammenfassungen.

Das ist ein Vorschlag, kein starres Schema. Entscheide die endgültige Struktur nach Query-Mustern und Firestore-Kosten. Private Daten müssen unter dem jeweiligen Nutzerpfad bleiben. Freundesdaten nur als bewusst freigegebene, minimale Projektion bereitstellen.

## 18. Leere Zustände und Beispieldaten

- Neue Konten erhalten einen kurzen Onboarding-Ablauf.
- Keine erfundenen persönlichen Messwerte oder historischen Workouts eintragen.
- Demo-Daten nur in einem klar markierten Demo-Modus, niemals im echten Konto.
- Bei leerer Trainingshistorie hilfreiche Erklärung und Button zum ersten Workout anzeigen.
- Alle Werte aus echten Einträgen oder explizit markierten Schätzungen berechnen.

## 19. Tests und Abnahmekriterien

Prüfe mindestens folgende Fälle:

1. Registrierung, Login, Logout und Wiederherstellung der Sitzung.
2. Nutzer A kann keine privaten Daten von Nutzer B lesen oder ändern.
3. Erstellter Trainingsplan bleibt nach Reload und erneutem Login vorhanden.
4. Workout kann gestartet, pausiert, fortgesetzt, beendet und nachträglich bearbeitet werden.
5. Sätze mit Gewicht, Körpergewicht, Wiederholungen und RIR werden korrekt gespeichert.
6. Jahresansicht zählt Tage, Wochen und Schaltjahre korrekt.
7. Umgebungswechsel passt Übungsauswahl an und erhält die ursprünglichen Pläne.
8. Protein-, Wasser- und Supplementeinträge werden gespeichert, bearbeitet und gelöscht.
9. Gemini-Voice funktioniert nach Mikrofonfreigabe; ohne Freigabe bleibt Textfunktion nutzbar.
10. Erkannte Spracheinträge werden vor dem Speichern zur Bestätigung gezeigt.
11. Freundschaftsanfragen erfordern beidseitige Zustimmung.
12. Freunde sehen nur ausgewählte Wettbewerbswerte und keine privaten Gesundheits-/Ernährungsdaten.
13. XP können nicht durch Client-Manipulation frei erhöht werden.
14. PWA ist installierbar und kann Workout-Eingaben offline zwischenspeichern.
15. Mobile Layouts funktionieren auf schmalen iPhone-Bildschirmen ohne abgeschnittene Inhalte.
16. Build ist fehlerfrei; keine API-Schlüssel oder Testdaten sind im Frontend offengelegt.

## 20. Priorisierte Umsetzungsreihenfolge

Implementiere in dieser Reihenfolge und halte das Projekt nach jeder Phase lauffähig:

**Phase 1 – Fundament:** App-Shell, Designsystem, responsive Navigation, Firebase Auth, Firestore, Security Rules.

**Phase 2 – Kerntraining:** Profile, Trainingsumgebungen, Übungsbibliothek, Planer, Workout-Logging und Jahres-Tracker.

**Phase 3 – Motivation:** XP, tägliche Aufgaben, Statistiken und private Freunde/Leaderboards.

**Phase 4 – Ernährung:** Protein, Wasser, Mahlzeiten und Supplement-Log.

**Phase 5 – KI:** Gemini-Coach, sichere Sprachfunktion, Sprach-zu-Log mit Bestätigung und Trainingsanalyse.

**Phase 6 – PWA & Qualität:** Manifest, Offline-Funktion, iPhone-Installation, Tests, Accessibility, Performance und Dokumentation.

Wenn der Umfang zu groß für einen einzelnen Generierungsschritt ist, implementiere zuerst eine vollständige, funktionierende Phase 1 und Phase 2, danach die weiteren Phasen im bestehenden Projekt. Lass keine leeren Platzhalter als fertige Features stehen. Dokumentiere klar, was externe Einrichtung erfordert.

---

# 21. EXAKTE 21ST.DEV-KOMPONENTEN-INTEGRATION: HERO-1 UND AQUARIUM-PROMPT

Die folgenden zwei vom Nutzer gelieferten 21st.dev-Komponenten samt vollständigen Quellcodes und Integrationsvorgaben sollen in das Projekt übernommen werden. Verwende sie zusammen mit Lenso UI, nicht als separates alternatives Designsystem. Analysiere zunächst den vorhandenen Stack. Wenn shadcn, Tailwind CSS oder TypeScript fehlen, richte sie korrekt ein. Lege Komponenten im passenden Standardordner `/components/ui` bzw. `src/components/ui` ab und passe Aliase konsistent an.

Verwendung und Integration:
- `Hero` ist der erste visuelle Welcome-/Landing-/Onboarding-Einstieg der App. Passe Titel, Untertitel und CTA-Texte an FORM an. Nutze Lenso UI als visuelle Grundlage und passe die Hero-Theme-Klassen kontrolliert so an, dass der Einstieg wie ein Teil derselben App wirkt. Der Hero muss nicht nach jedem Login erneut erscheinen.
- `AquariumPrompt` ist der zentrale Eingabe-/Prompt-Bereich im Gemini-KI-Chat. Verbinde `onSubmit` mit der echten Gemini-Chatfunktion und zeige gesendete Nachrichten sowie KI-Antworten in einem separaten, dauerhaft bzw. gemäß Datenschutz speicherbaren Chatverlauf. Ergänze Lenso-basierte Chat-Bubbles, Statusanzeigen, Fehlerzustände, Gesprächsaktionen und einen Mikrofon-/Audio-Button. Die Aquarium-Komponente selbst stellt nur eine animierte Texteingabe bereit; sie ersetzt weder den Chatverlauf noch die Gemini-Integration oder die Live-Audiofunktion.
- Die Aquarium-Animation soll als besonderer Teil der Chat-Eingabe erhalten bleiben, aber farblich, typografisch und räumlich in das Lenso-Design eingebettet werden. Die restliche App soll ruhig und minimalistisch bleiben. Berücksichtige reduzierte Bewegung (`prefers-reduced-motion`), mobile Performance, Akkuverbrauch und eine saubere Deaktivierungs-/Fallback-Möglichkeit.
- Bewahre die wesentlichen Funktionen, Props und Interaktionen der gelieferten Komponenten. Passe nur notwendige Theme-Klassen, äußere Einbettungen oder technische Kompatibilitätsdetails kontrolliert an und dokumentiere jede Abweichung vom gelieferten Quellcode.
- Die Komponenten müssen nicht beide auf dem Dashboard erscheinen. Vermeide doppelte Demo-Seiten in der Navigation. Erstelle Demos nur als interne Vorschau oder Story.
- Verwende die Lenso-UI-Komponenten und -Tokens für angrenzende Navigation, Buttons, Dialoge, Menüs und andere Controls, damit Hero und KI-Chat tatsächlich mit dem Lenso-System verschmelzen.

## 21A. HERO-1 – Integrationsanweisung und Quellcode

You are given a task to integrate an existing React component in the codebase

The codebase should support:
- shadcn project structure
- Tailwind CSS
- Typescript

If it doesn't, provide instructions on how to setup project via shadcn CLI, install Tailwind or Typescript.

Determine the default path for components and styles.
If default path for components is not /components/ui, provide instructions on why it's important to create this folder
Copy-paste this component to /components/ui folder:

`hero-1.tsx`

```tsx
"use client"

import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface HeroProps {
  eyebrow?: string
  title: string
  subtitle: string
  ctaLabel?: string
  ctaHref?: string
}

export function Hero({
  eyebrow = "Innovate Without Limits",
  title,
  subtitle,
  ctaLabel = "Explore Now",
  ctaHref = "#",
}: HeroProps) {
  return (
    <section
      id="hero"
      className="relative mx-auto w-full pt-40 px-6 text-center md:px-8 
      min-h-[calc(100vh-40px)] overflow-hidden 
      bg-[linear-gradient(to_bottom,#fff,#ffffff_50%,#e8e8e8_88%)]  
      dark:bg-[linear-gradient(to_bottom,#000,#0000_30%,#898e8e_78%,#ffffff_99%_50%)] 
      rounded-b-xl"
    >
      {/* Grid BG */}
      <div
        className="absolute -z-10 inset-0 opacity-80 h-[600px] w-full 
        bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)] 
        dark:bg-[linear-gradient(to_right,#333_1px,transparent_1px),linear-gradient(to_bottom,#333_1px,transparent_1px)]
        bg-[size:6rem_5rem] 
        [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)]"
      />

      {/* Radial Accent */}
      <div
        className="absolute left-1/2 top-[calc(100%-90px)] lg:top-[calc(100%-150px)] 
        h-[500px] w-[700px] md:h-[500px] md:w-[1100px] lg:h-[750px] lg:w-[140%] 
        -translate-x-1/2 rounded-[100%] border-[#B48CDE] bg-white dark:bg-black 
        bg-[radial-gradient(closest-side,#fff_82%,#000000)] 
        dark:bg-[radial-gradient(closest-side,#000_82%,#ffffff)] 
        animate-fade-up"
      />

      {/* Eyebrow */}
      {eyebrow && (
        <a href="#" className="group">
          <span
            className="text-sm text-gray-600 dark:text-gray-400 font-geist mx-auto px-5 py-2 
            bg-gradient-to-tr from-zinc-300/5 via-gray-400/5 to-transparent  
            border-[2px] border-gray-300/20 dark:border-white/5 
            rounded-3xl w-fit tracking-tight uppercase flex items-center justify-center"
          >
            {eyebrow}
            <ChevronRight className="inline w-4 h-4 ml-2 transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        </a>
      )}

      {/* Title */}
      <h1
        className="animate-fade-in -translate-y-4 text-balance 
        bg-gradient-to-br from-black from-30% to-black/40 
        bg-clip-text py-6 text-5xl font-semibold leading-none tracking-tighter 
        text-transparent opacity-0 sm:text-6xl md:text-7xl lg:text-8xl 
        dark:from-white dark:to-white/40"
      >
        {title}
      </h1>

      {/* Subtitle */}
      <p
        className="animate-fade-in mb-12 -translate-y-4 text-balance 
        text-lg tracking-tight text-gray-600 dark:text-gray-400 
        opacity-0 md:text-xl"
      >
        {subtitle}
      </p>

      {/* CTA */}
      {ctaLabel && (
        <div className="flex justify-center">
          <Button
            asChild
            className="mt-[-20px] w-fit md:w-52 z-20 font-geist tracking-tighter text-center text-lg"
          >
            <a href={ctaHref}>{ctaLabel}</a>
          </Button>
        </div>
      )}

      {/* Bottom Fade */}
      <div
        className="animate-fade-up relative mt-32 opacity-0 [perspective:2000px] 
        after:absolute after:inset-0 after:z-50 
        after:[background:linear-gradient(to_top,hsl(var(--background))_10%,transparent)]"
      />
    </section>
  )
}
```

`demo.tsx`

```tsx
import { Hero } from "@/components/ui/hero-1";

export default function DemoOne() {
  return (
    <Hero title="Build smarter tools for modern teams"
      subtitle="Streamline your workflow and boost productivity with intuitive solutions. Security, speed, and simplicity—all in one platform."
      eyebrow="Next-Gen Productivity"
      ctaLabel="Get Started"
      ctaHref="#"/>
  );
}
```

Install NPM dependencies:

```bash
lucide-react
```

Extend existing Tailwind 4 `index.css` with this code (or if project uses Tailwind 3, extend `tailwind.config.js` or `globals.css`):

```css
@import "tailwindcss";
@import "tw-animate-css";

@keyframes fade-in {
  0% {
    opacity: 0;
    transform: translateY(20px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fade-up {
  0% {
    opacity: 0;
    transform: translateY(40px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}
```

Implementation Guidelines

1. Analyze the component structure and identify all required dependencies.
2. Review the component's arguments and state.
3. Identify any required context providers or hooks and install them.
4. Determine the intended data/props, state management, required assets, responsive behavior and best place to use this component. Answer these implementation questions using the product requirements above; do not interrupt development with unnecessary questions.

Steps to integrate

0. Copy/paste all the code above into the correct directories.
1. Install external dependencies.
2. Use real, legally usable image assets only if the component actually requires images. Do not insert random Unsplash imagery into the fitness dashboard.
3. Use lucide-react icons for SVGs or logos if the component requires them.

## 21B. AQUARIUM-PROMPT – Integrationsanweisung und Quellcode

You are given a task to integrate an existing React component in the codebase

The codebase should support:
- shadcn project structure
- Tailwind CSS
- Typescript

If it doesn't, provide instructions on how to setup project via shadcn CLI, install Tailwind or Typescript.

Determine the default path for components and styles.
If default path for components is not /components/ui, provide instructions on why it's important to create this folder
Copy-paste this component to /components/ui folder:

`aquarium-prompt.tsx`

```tsx
"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from "react";
import { AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, type AnimationPlaybackControls, type MotionValue } from "framer-motion";

// ---- aquarium-prompt.tsx ----
/* eslint-disable react-hooks/refs -- these rules assume code runs while rendering; here refs, timers and setState are used in handlers, effects and animation frames, and the animation state lives in refs on purpose */

// Icons: Framework7 Icons (MIT) via Iconify, SF Symbols style. Inlined so the file has no icon dependency.
const ICON = {
  arrow_up: "<path fill=\"currentColor\" d=\"M27.988 50.137c1.22 0 2.11-.844 2.11-2.063V17.207l-.188-4.992l7.008 7.687l5.344 5.25c.375.375.937.563 1.476.563c1.172 0 2.04-.89 2.04-2.04c0-.562-.212-1.054-.657-1.523L29.56 6.566c-.446-.468-.985-.703-1.57-.703c-.563 0-1.102.235-1.548.703L10.88 22.152c-.445.47-.656.961-.656 1.524c0 1.148.867 2.039 2.015 2.039c.563 0 1.125-.188 1.5-.563l5.32-5.25l7.032-7.71l-.188 5.015v30.867c0 1.219.867 2.063 2.086 2.063\"/>",
} as const;

export type AquariumPromptProps = {
  title?: string;
  placeholder?: string;
  /** called with the text when it's sent */
  onSubmit?: (text: string) => void;
  /** how many fish swim in the tank */
  fish?: number;
  /** Demo itself until someone touches it. Off by default. */
  autoplay?: boolean;
  className?: string;
};

// ─── The tank ──────────────────────────────────────────────────────────────────
// Everything is drawn at a quarter of the resolution and scaled up without smoothing, so the water, the light and
// the fish are crisp pixel art. The water is a dithered gradient with moving caustics; the fish are boids that
// school with their own kind, steer clear of the walls, flee the pointer, gather round the caret while you type,
// and all swim into the box when you send.

const PX = 4; // CSS pixels per tank pixel
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

type RGB = [number, number, number];
type Species = { body: RGB; belly: RGB; fin: RGB; stripe?: RGB; len: number; tall: number; school: number; speed: number };
const SPECIES: Species[] = [
  { body: [255, 128, 34], belly: [255, 170, 80], fin: [214, 82, 16], stripe: [255, 255, 255], len: 13, tall: 0.5, school: 3, speed: 1 }, // clownfish
  { body: [36, 92, 220], belly: [70, 140, 240], fin: [255, 214, 40], len: 14, tall: 0.55, school: 4, speed: 1.05 }, // blue tang
  { body: [255, 214, 32], belly: [255, 236, 110], fin: [240, 180, 0], len: 10, tall: 0.62, school: 4, speed: 1.1 }, // yellow tang
  { body: [170, 206, 228], belly: [222, 240, 250], fin: [120, 160, 190], len: 7, tall: 0.38, school: 10, speed: 1.35 }, // sardines
];

type Fish = { x: number; y: number; vx: number; vy: number; s: number; size: number; phase: number; dart: number; gone: number };
type Bubble = { x: number; y: number; r: number; v: number; wob: number };
type Ripple = { x: number; y: number; t0: number };

function spawnFish(n: number, W: number, H: number): Fish[] {
  const out: Fish[] = [];
  let s = 0;
  while (out.length < n) {
    const sp = SPECIES[s % SPECIES.length];
    const cx = 40 + Math.random() * (W - 80);
    const cy = 40 + Math.random() * (H - 90);
    const dir = Math.random() < 0.5 ? -1 : 1;
    for (let k = 0; k < sp.school && out.length < n; k++)
      out.push({ x: cx + (Math.random() - 0.5) * 60, y: cy + (Math.random() - 0.5) * 40, vx: dir * (0.6 + Math.random() * 0.5), vy: (Math.random() - 0.5) * 0.3, s: s % SPECIES.length, size: 0.85 + Math.random() * 0.3, phase: Math.random() * 6.28, dart: 0, gone: 0 });
    s++;
  }
  return out;
}

/** paint one fish into the pixel buffer, sampled per pixel so a turning fish stays crisp */
function paintFish(buf: Uint8ClampedArray, w: number, h: number, f: Fish, t: number) {
  const sp = SPECIES[f.s];
  const L = sp.len * f.size; // tank pixels
  const T = L * sp.tall;
  const cx = f.x / PX;
  const cy = f.y / PX;
  const facing = f.vx >= 0 ? 1 : -1;
  const tilt = clamp(Math.atan2(f.vy, Math.abs(f.vx) + 0.001), -0.6, 0.6) * facing;
  const ca = Math.cos(-tilt);
  const sa = Math.sin(-tilt);
  const wag = Math.sin(f.phase) * 0.35;
  const R = Math.ceil(L * 0.75);
  const alpha = 1 - f.gone;
  if (alpha <= 0.02) return;
  for (let py = Math.floor(cy - R); py <= cy + R; py++) {
    if (py < 0 || py >= h) continue;
    for (let px = Math.floor(cx - R); px <= cx + R; px++) {
      if (px < 0 || px >= w) continue;
      // into the fish's own frame: u along the body (head at +L/2), v across it
      const dx = (px + 0.5 - cx) * facing;
      const dy = py + 0.5 - cy;
      const u = dx * ca - dy * sa * facing;
      const v = dx * sa * facing + dy * ca;
      let col: RGB | null = null;
      const bu = u / (L * 0.5);
      const bv = v / (T * 0.5);
      if (bu * bu + bv * bv <= 1) {
        // body: lighter belly, a darker back, stripes for the clownfish, an eye near the head
        col = v > T * 0.12 ? sp.belly : v < -T * 0.22 ? sp.fin : sp.body;
        if (sp.stripe && (Math.abs(u - L * 0.12) < 0.9 || Math.abs(u + L * 0.18) < 0.8)) col = sp.stripe;
        if (Math.abs(u - L * 0.3) < 0.75 && Math.abs(v + T * 0.08) < 0.75) col = [18, 22, 30];
      } else {
        // the tail: a fan behind the body that wags
        const tu = -u - L * 0.42;
        const tv = v - wag * tu;
        if (tu > 0 && tu < L * 0.32 && Math.abs(tv) < tu * 0.95 + 0.4) col = sp.fin;
        // a dorsal fin
        else if (u > -L * 0.15 && u < L * 0.15 && v < -T * 0.45 && v > -T * 0.45 - (L * 0.15 - Math.abs(u)) * 0.9) col = sp.fin;
      }
      if (!col) continue;
      const i = (py * w + px) * 4;
      buf[i] = buf[i] + (col[0] - buf[i]) * alpha;
      buf[i + 1] = buf[i + 1] + (col[1] - buf[i + 1]) * alpha;
      buf[i + 2] = buf[i + 2] + (col[2] - buf[i + 2]) * alpha;
    }
  }
  void t;
}

const STOP = Symbol("stop");

/**
 * Aquarium Prompt: an AI prompt box floating in a pixel-art aquarium.
 * A shoal of pixel fish swims behind the frosted glass, each kind schooling with its own: clownfish, blue and
 * yellow tangs, and a fast flicker of sardines. Move the pointer through the water and they scatter; click the
 * water and a ripple sends them darting. Type, and they crowd round the caret to watch, a bubble rising with each
 * key. Press send and they all swim into the box with your message, which floats up as a bubble and pops.
 * Keyboard: it's a normal text field; Enter sends.
 */
export function AquariumPrompt({ title = "What's on your mind?", placeholder = "Ask anything", onSubmit, fish: fishCount = 26, autoplay = false, className = "" }: AquariumPromptProps) {
  const reduced = !!useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState("");
  const [sent, setSent] = useState<{ id: number; text: string } | null>(null);
  const inView = useInView(rootRef, { amount: 0.15 });
  const inViewRef = useRef(inView);
  inViewRef.current = inView;
  const labelId = useId();

  const world = useRef({
    fish: [] as Fish[],
    bubbles: [] as Bubble[],
    ripples: [] as Ripple[],
    ptr: { x: -999, y: -999, on: false, t: 0 },
    caret: { x: 0, y: 0, t: -99 },
    gulp: { x: 0, y: 0, t: -99 },
    W: 0,
    H: 0,
  });

  // ─── caret position, for the fish to gather round ───
  const caretAt = useCallback(() => {
    const inp = inputRef.current;
    const root = rootRef.current;
    if (!inp || !root) return null;
    const ctx = document.createElement("canvas").getContext("2d")!;
    const cs = getComputedStyle(inp);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const before = inp.value.slice(0, inp.selectionStart ?? inp.value.length);
    const r = inp.getBoundingClientRect();
    const b = root.getBoundingClientRect();
    const x = r.left - b.left + parseFloat(cs.paddingLeft) + Math.min(ctx.measureText(before).width - inp.scrollLeft, r.width - 20);
    return { x, y: r.top - b.top + r.height / 2 };
  }, []);

  const typed = useCallback(() => {
    const c = caretAt();
    if (!c) return;
    const w = world.current;
    w.caret = { x: c.x, y: c.y, t: performance.now() };
    w.bubbles.push({ x: c.x + (Math.random() - 0.5) * 6, y: c.y - 10, r: 1 + Math.round(Math.random()), v: 0.5 + Math.random() * 0.4, wob: Math.random() * 6 });
  }, [caretAt]);

  // ─── the loop ───
  useEffect(() => {
    const cv = canvasRef.current;
    const root = rootRef.current;
    if (!cv || !root) return;
    const ctx = cv.getContext("2d")!;
    const low = document.createElement("canvas");
    const lctx = low.getContext("2d", { willReadFrequently: true })!;
    let img: ImageData | null = null;
    const w = world.current;
    const size = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w.W = root.clientWidth;
      w.H = root.clientHeight;
      cv.width = Math.round(w.W * dpr);
      cv.height = Math.round(w.H * dpr);
      low.width = Math.ceil(w.W / PX);
      low.height = Math.ceil(w.H / PX);
      img = lctx.createImageData(low.width, low.height);
      if (!w.fish.length) w.fish = spawnFish(fishCount, w.W, w.H);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(root);
    let raf = 0;
    let last = performance.now();
    const t0 = last;

    const step = (dt: number, now: number) => {
      const { fish, ptr, caret, gulp, W, H } = w;
      const typing = now - caret.t < 1600;
      const gulping = now - gulp.t < 1400;
      const k = dt * 60;
      for (let i = 0; i < fish.length; i++) {
        const f = fish[i];
        const sp = SPECIES[f.s];
        let ax = 0;
        let ay = 0;
        // school with your own kind
        let cx = 0;
        let cy = 0;
        let avx = 0;
        let avy = 0;
        let n = 0;
        for (let j = 0; j < fish.length; j++) {
          if (i === j) continue;
          const o = fish[j];
          const dx = o.x - f.x;
          const dy = o.y - f.y;
          const d2 = dx * dx + dy * dy;
          const minD = (sp.len + SPECIES[o.s].len) * PX * 0.56;
          if (d2 < minD * minD && d2 > 0.01) {
            const d = Math.sqrt(d2);
            ax -= (dx / d) * (minD - d) * 0.012;
            ay -= (dy / d) * (minD - d) * 0.012;
          }
          if (o.s === f.s && d2 < 70 * 70) {
            cx += o.x;
            cy += o.y;
            avx += o.vx;
            avy += o.vy;
            n++;
          }
        }
        if (n) {
          ax += (cx / n - f.x) * 0.0005 + (avx / n - f.vx) * 0.022;
          ay += (cy / n - f.y) * 0.0005 + (avy / n - f.vy) * 0.022;
        }
        // each kind roams its own slow path round the tank, so the schools spread out
        const ts = now / 1000;
        const hx = W * (0.5 + 0.38 * Math.sin(ts * 0.07 + f.s * 1.9));
        const hy = H * (0.46 + 0.28 * Math.cos(ts * 0.09 + f.s * 2.7));
        ax += (hx - f.x) * 0.00035;
        ay += (hy - f.y) * 0.00035;
        // wander
        f.phase += (0.18 + Math.hypot(f.vx, f.vy) * 0.12) * k;
        ax += Math.sin(now * 0.0007 + i * 1.7) * 0.012;
        ay += Math.cos(now * 0.0009 + i * 2.3) * 0.008;
        // walls, the surface and the sand
        const m = 36;
        if (f.x < m) ax += (m - f.x) * 0.006;
        if (f.x > W - m) ax -= (f.x - (W - m)) * 0.006;
        if (f.y < m) ay += (m - f.y) * 0.006;
        if (f.y > H - m - 30) ay -= (f.y - (H - m - 30)) * 0.008;
        // the pointer frightens them
        if (ptr.on && !gulping) {
          const dx = f.x - ptr.x;
          const dy = f.y - ptr.y;
          const d = Math.hypot(dx, dy);
          if (d < 110 && d > 0.1) {
            const p = (110 - d) / 110;
            ax += (dx / d) * p * 0.6;
            ay += (dy / d) * p * 0.6;
            f.dart = Math.max(f.dart, p);
          }
        }
        // ripples too
        for (const r of w.ripples) {
          const age = (now - r.t0) / 1000;
          if (age > 0.6) continue;
          const dx = f.x - r.x;
          const dy = f.y - r.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 160) {
            ax += (dx / d) * 0.5 * (1 - d / 160);
            ay += (dy / d) * 0.5 * (1 - d / 160);
            f.dart = 1;
          }
        }
        // typing: come and look, but keep a polite distance
        if (typing && !gulping) {
          const dx = caret.x - f.x;
          const dy = caret.y - f.y;
          const d = Math.hypot(dx, dy) || 1;
          const want = 46 + (i % 5) * 9;
          const pull = (d - want) * 0.0016 * (1 - (now - caret.t) / 1600);
          ax += (dx / d) * pull;
          ay += (dy / d) * pull;
        }
        // send: everyone swims into the box
        if (gulping) {
          const dx = gulp.x - f.x;
          const dy = gulp.y - f.y;
          const d = Math.hypot(dx, dy) || 1;
          ax += (dx / d) * 0.32;
          ay += (dy / d) * 0.32;
          if (d < 26) f.gone = Math.min(1, f.gone + 0.12 * k);
        } else if (f.gone > 0) {
          f.gone = Math.max(0, f.gone - 0.03 * k);
          if (f.gone > 0.9) {
            // come back in from the side
            f.x = Math.random() < 0.5 ? -20 : W + 20;
            f.y = 40 + Math.random() * (H - 120);
            f.vx = f.x < 0 ? 1 : -1;
          }
        }
        f.dart = Math.max(0, f.dart - 0.02 * k);
        const maxV = (reduced ? 0.6 : 1.25) * sp.speed * (1 + f.dart * 2.2 + (gulping ? 1.6 : 0));
        f.vx += ax * k;
        f.vy += ay * k;
        const v = Math.hypot(f.vx, f.vy);
        const minV = 0.35 * sp.speed;
        if (v > maxV) {
          f.vx *= maxV / v;
          f.vy *= maxV / v;
        } else if (v < minV) {
          f.vx *= minV / Math.max(v, 0.01);
          f.vy *= minV / Math.max(v, 0.01);
        }
        f.vy *= 0.985;
        f.x += f.vx * k;
        f.y += f.vy * k;
      }
      // bubbles rise and wobble
      if (Math.random() < 0.04 * k) w.bubbles.push({ x: W * (0.08 + Math.random() * 0.84), y: H - 20, r: 1 + Math.round(Math.random()), v: 0.35 + Math.random() * 0.4, wob: Math.random() * 6 });
      w.bubbles = w.bubbles.filter((b) => {
        b.y -= b.v * k;
        b.wob += 0.08 * k;
        return b.y > -10;
      });
      w.ripples = w.ripples.filter((r) => now - r.t0 < 1200);
    };

    const draw = (now: number) => {
      if (!img) return;
      const lw = low.width;
      const lh = low.height;
      const d = img.data;
      const t = (now - t0) / 1000;
      // water: a dithered gradient, a soft light from the top and moving caustics
      for (let y = 0; y < lh; y++) {
        const gy = y / lh;
        for (let x = 0; x < lw; x++) {
          const i = (y * lw + x) * 4;
          const c1 = Math.sin(x * 0.21 + t * 0.9 + Math.sin(y * 0.17 + t * 0.6) * 1.6) + Math.sin(y * 0.19 - t * 0.7 + Math.sin(x * 0.13 - t * 0.5) * 1.4);
          const caustic = c1 > 1.25 ? (reduced ? 0.6 : 1) * (1 - gy * 0.7) : 0;
          const rays = Math.max(0, Math.sin((x - y * 0.55) * 0.09 + t * 0.15)) ** 6 * (1 - gy) * 0.5;
          const dither = BAYER[(y & 3) * 4 + (x & 3)] * 0.09;
          const g = clamp(gy + dither);
          const level = Math.round(g * 6) / 6; // posterised into bands
          let r = 168 - 120 * level;
          let gg = 236 - 62 * level;
          let b = 242 - 46 * level;
          const glow = caustic * 0.22 + rays * 0.35;
          r += (255 - r) * glow;
          gg += (255 - gg) * glow;
          b += (255 - b) * glow;
          d[i] = r;
          d[i + 1] = gg;
          d[i + 2] = b;
          d[i + 3] = 255;
        }
      }
      // sand and swaying weed along the bottom
      const sandTop = lh - 6;
      for (let y = sandTop; y < lh; y++)
        for (let x = 0; x < lw; x++) {
          const i = (y * lw + x) * 4;
          const bump = Math.sin(x * 0.3) * 0.8 + Math.sin(x * 0.11) * 1.4;
          if (y < sandTop + 2 + bump) continue;
          const shade = ((x * 7 + y * 13) % 5 === 0 ? 18 : 0) + (y - sandTop) * 3;
          d[i] = 236 - shade;
          d[i + 1] = 214 - shade;
          d[i + 2] = 170 - shade;
        }
      for (let s = 0; s < lw; s += 11) {
        const base = s + ((s * 7) % 5);
        const tall = 8 + ((s * 13) % 9);
        for (let k = 0; k < tall; k++) {
          const x = Math.round(base + Math.sin(t * 1.3 + s + k * 0.35) * (k * 0.12));
          const y = sandTop - k + 2;
          if (x < 0 || x >= lw || y < 0) continue;
          const i = (y * lw + x) * 4;
          const dark = k % 3 === 0;
          d[i] = dark ? 34 : 52;
          d[i + 1] = dark ? 130 : 160;
          d[i + 2] = dark ? 96 : 110;
        }
      }
      // bubbles
      for (const b of w.bubbles) {
        const bx = Math.round((b.x + Math.sin(b.wob) * 3) / PX);
        const by = Math.round(b.y / PX);
        for (let yy = -b.r; yy <= b.r; yy++)
          for (let xx = -b.r; xx <= b.r; xx++) {
            const x = bx + xx;
            const y = by + yy;
            if (x < 0 || y < 0 || x >= lw || y >= lh) continue;
            const r2 = xx * xx + yy * yy;
            if (r2 > b.r * b.r + 0.5) continue;
            const i = (y * lw + x) * 4;
            const rim = r2 >= b.r * b.r - 0.5 || b.r === 1;
            const k = rim ? 0.75 : 0.25;
            d[i] += (255 - d[i]) * k;
            d[i + 1] += (255 - d[i + 1]) * k;
            d[i + 2] += (255 - d[i + 2]) * k;
          }
      }
      // ripples
      for (const r of w.ripples) {
        const age = (now - r.t0) / 1000;
        const rad = (age * 140) / PX;
        const a = 0.6 * (1 - age / 1.2);
        const cx = r.x / PX;
        const cy = r.y / PX;
        const steps = Math.max(12, Math.round(rad * 6));
        for (let s = 0; s < steps; s++) {
          const ang = (s / steps) * Math.PI * 2;
          const x = Math.round(cx + Math.cos(ang) * rad);
          const y = Math.round(cy + Math.sin(ang) * rad * 0.8);
          if (x < 0 || y < 0 || x >= lw || y >= lh) continue;
          const i = (y * lw + x) * 4;
          d[i] += (255 - d[i]) * a;
          d[i + 1] += (255 - d[i + 1]) * a;
          d[i + 2] += (255 - d[i + 2]) * a;
        }
      }
      for (const f of w.fish) paintFish(d, lw, lh, f, t);
      lctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(low, 0, 0, lw * PX * (cv.width / w.W), lh * PX * (cv.height / w.H));
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (inViewRef.current && !document.hidden) {
        step(dt, now);
        draw(now);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [fishCount, reduced]);

  // ─── the pointer in the water ───
  const local = (e: { clientX: number; clientY: number }) => {
    const b = rootRef.current!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const p = local(e);
    Object.assign(world.current.ptr, { x: p.x, y: p.y, on: true, t: performance.now() });
  };
  const onLeave = () => {
    world.current.ptr.on = false;
  };
  const onWaterDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (formRef.current?.contains(e.target as Node)) return;
    const p = local(e);
    world.current.ripples.push({ x: p.x, y: p.y, t0: performance.now() });
  };

  // ─── sending ───
  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const v = text.trim();
    if (!v) return;
    const b = rootRef.current!.getBoundingClientRect();
    const r = (sendRef.current ?? inputRef.current)!.getBoundingClientRect();
    const fr = formRef.current!.getBoundingClientRect();
    world.current.gulp = { x: (fr.left + fr.right) / 2 - b.left, y: r.top + r.height / 2 - b.top, t: performance.now() };
    setSent({ id: Date.now(), text: v });
    setText("");
    onSubmit?.(v);
  };
  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), 2200);
    return () => clearTimeout(t);
  }, [sent]);

  // ─── Autoplay: a ghost finger stirs the water, then types and sends ───
  const gx = useMotionValue(0);
  const gy = useMotionValue(0);
  const gs = useMotionValue(1);
  const go = useMotionValue(0);
  useEffect(() => {
    if (!autoplay || reduced) return;
    const root = rootRef.current;
    if (!root) return;
    let alive = true;
    const running = new Set<AnimationPlaybackControls>();
    const abort = () => {
      if (!alive) return;
      alive = false;
      running.forEach((c) => c.stop());
      world.current.ptr.on = false;
      animate(go, 0, { duration: 0.2 });
    };
    const onTouch = (e: Event) => e.isTrusted && abort();
    root.addEventListener("pointerdown", onTouch, true);
    root.addEventListener("keydown", onTouch, true);
    const wait = (ms: number) =>
      new Promise<void>((res, rej) => {
        let left = ms;
        let lastT = performance.now();
        const tick = () => {
          if (!alive) return rej(STOP);
          const t = performance.now();
          if (inViewRef.current) left -= t - lastT;
          lastT = t;
          if (left <= 0) res();
          else setTimeout(tick, Math.min(60, Math.max(16, left)));
        };
        tick();
      });
    const run = (mv: MotionValue<number>, target: number, duration: number, e: [number, number, number, number] = [0.4, 0, 0.2, 1]) =>
      new Promise<void>((res, rej) => {
        if (!alive) return rej(STOP);
        if (Math.abs(mv.get() - target) < 0.01) return res();
        const c = animate(mv, target, { duration, ease: e, onComplete: () => (running.delete(c), res()) });
        running.add(c);
      });
    const follow = () => Object.assign(world.current.ptr, { x: gx.get(), y: gy.get(), on: go.get() > 0.5, t: performance.now() });
    const offs = [gx.on("change", follow), gy.on("change", follow)];
    const PROMPTS = ["Plan a slow weekend in Lisbon", "Name my new coffee shop", "Explain tides like I'm five"];
    (async () => {
      let n = 0;
      while (alive) {
        await wait(1000);
        const W = root.clientWidth;
        const H = root.clientHeight;
        gx.set(W * 0.12);
        gy.set(H * 0.75);
        await run(go, 1, 0.3);
        // stir the water
        await Promise.all([run(gx, W * 0.42, 1.3, [0.45, 0, 0.55, 1]), run(gy, H * 0.82, 1.3)]);
        await Promise.all([run(gx, W * 0.8, 1.2, [0.45, 0, 0.55, 1]), run(gy, H * 0.3, 1.2)]);
        await run(gs, 0.8, 0.08);
        world.current.ripples.push({ x: gx.get(), y: gy.get(), t0: performance.now() });
        await run(gs, 1, 0.14);
        await wait(700);
        // type
        const ir = inputRef.current!.getBoundingClientRect();
        const b = root.getBoundingClientRect();
        await Promise.all([run(gx, ir.left - b.left + 40, 0.6), run(gy, ir.top - b.top + ir.height / 2, 0.6)]);
        await run(gs, 0.8, 0.08);
        await run(gs, 1, 0.12);
        await run(go, 0, 0.25);
        const p = PROMPTS[n++ % PROMPTS.length];
        for (let i = 1; i <= p.length; i++) {
          await wait(62 + Math.random() * 50);
          setText(p.slice(0, i));
        }
        await wait(900);
        const sr = sendRef.current!.getBoundingClientRect();
        gx.set(sr.left - b.left + sr.width / 2 + 30);
        gy.set(sr.top - b.top + sr.height / 2 + 30);
        await run(go, 1, 0.2);
        await Promise.all([run(gx, sr.left - b.left + sr.width / 2, 0.4), run(gy, sr.top - b.top + sr.height / 2, 0.4)]);
        await run(gs, 0.8, 0.08);
        sendRef.current?.click();
        await run(gs, 1, 0.12);
        await run(go, 0, 0.3);
        await wait(3200);
      }
    })().catch((e) => e !== STOP && console.error(e));
    return () => {
      abort();
      offs.forEach((o) => o());
      root.removeEventListener("pointerdown", onTouch, true);
      root.removeEventListener("keydown", onTouch, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, reduced]);

  // the text field grows the caret effect on its own (it is a controlled input)
  useEffect(() => {
    if (text) requestAnimationFrame(typed);
  }, [text, typed]);

  return (
    <div
      ref={rootRef}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onPointerDown={onWaterDown}
      className={`relative h-[440px] w-full max-w-[880px] select-none overflow-hidden rounded-[28px] bg-[#7fd3e3] shadow-[0_0_0_1px_rgba(0,0,0,.05),0_24px_48px_-28px_rgba(0,60,80,.55)] sm:h-[460px] ${className}`}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5">
        <h3 id={labelId} className="m-0 text-center text-[clamp(26px,4.4vw,40px)] font-light tracking-[-0.03em] text-[#0b4757] [text-shadow:0_1px_0_rgba(255,255,255,.35)]">
          {title}
        </h3>
        <form
          ref={formRef}
          onSubmit={send}
          className="pointer-events-auto relative mt-6 flex w-full max-w-[560px] items-center gap-2 rounded-[22px] border border-white/60 bg-white/45 p-2 pl-5 shadow-[0_18px_40px_-20px_rgba(0,70,90,.55),inset_0_1px_0_rgba(255,255,255,.7)] backdrop-blur-xl"
        >
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onClick={typed}
            placeholder={placeholder}
            aria-labelledby={labelId}
            className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-[#06303b] outline-none placeholder:text-[#2c6878]/70"
          />
          <motion.button
            ref={sendRef}
            type="submit"
            disabled={!text.trim()}
            aria-label="Send"
            whileTap={{ scale: 0.9 }}
            animate={{ backgroundColor: text.trim() ? "#0b4757" : "rgba(11,71,87,.25)" }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b4757]"
          >
            <svg viewBox="0 0 56 56" width={17} height={17} aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICON.arrow_up }} />
          </motion.button>
          {/* the message floats up out of the box as a bubble and pops */}
          <AnimatePresence>
            {sent && (
              <motion.div
                key={sent.id}
                aria-live="polite"
                initial={{ y: 0, opacity: 0, scale: 0.6 }}
                animate={{ y: -150, opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 1.15] }}
                transition={{ duration: 2.1, ease: [0.3, 0.1, 0.4, 1], opacity: { times: [0, 0.12, 0.8, 1], duration: 2.1 } }}
                style={{ x: "-50%" }}
                className="pointer-events-none absolute left-1/2 top-0 max-w-[80%] truncate rounded-full border border-white/70 bg-white/40 px-4 py-1.5 text-[14px] text-[#06303b] shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_8px_20px_-10px_rgba(0,70,90,.6)] backdrop-blur-md"
              >
                {sent.text}
              </motion.div>
            )}
          </AnimatePresence>
        </form>
        <p className="m-0 mt-3 text-[12.5px] text-[#0b4757]/70">Move through the water, or tap it.</p>
      </div>
      {/* ghost finger for the self-demo */}
      <motion.span
        aria-hidden="true"
        style={{ x: gx, y: gy, scale: gs, opacity: go }}
        className="pointer-events-none absolute left-0 top-0 z-30 -ml-[15px] -mt-[15px] h-[30px] w-[30px] rounded-full border-[1.5px] border-white/90 bg-[#0b4757]/20 shadow-[0_4px_14px_rgba(0,0,0,.18)] backdrop-blur-[2px]"
      />
    </div>
  );
}
```

`demo.tsx`

```tsx
import { AquariumPrompt } from "@/components/ui/aquarium-prompt";

export default function Demo() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center p-6">
      <AquariumPrompt />
    </div>
  );
}
```

Install NPM dependencies:

```bash
framer-motion
```

Implementation Guidelines

1. Analyze the component structure and identify all required dependencies.
2. Review the component's arguments and state.
3. Identify any required context providers or hooks and install them.
4. Determine the props, state management, required assets, responsive behavior and correct place to use the component from the product requirements. Do not pause for questions whose answers are already supplied in this prompt.
5. Integrate the supplied 21st.dev components into Lenso UI. Keep Lenso/StyleX components styled through their documented APIs and the supplied Tailwind/shadcn components styled through their own classes; do not make one system globally overwrite the other.

Steps to integrate

0. Copy/paste all the code above into the correct directories.
1. Install external dependencies.
2. Use image assets only when genuinely required; do not fill the app with unrelated stock photography.
3. Use lucide-react icons for any additional UI icons.

## 22. Endgültige Ausführung

Beginne jetzt mit der Analyse des vorhandenen Projekts und implementiere die App. Priorisiere eine echte, sichere und dauerhaft speichernde Basis vor dekorativen Effekten. Erstelle anschließend die oben beschriebenen Seiten und Funktionen. Gib nach der Umsetzung eine kurze Liste der tatsächlich implementierten Features, der noch benötigten Firebase-/Gemini-Einstellungen und der Tests, die erfolgreich ausgeführt wurden. Behaupte nicht, dass eine Funktion fertig ist, wenn sie nur ein Mockup oder ein nicht verbundenes UI-Element ist.
