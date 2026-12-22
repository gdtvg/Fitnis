import type { ScientificStudy } from "../types/fitness";

/**
 * Curated registry of verified scientific studies & consensus statements.
 * Stored independently from exercises so UI cards and AI plans always cite
 * verifiable publications without fabricating DOIs or percentages.
 */
export const SCIENTIFIC_STUDIES: ScientificStudy[] = [
  {
    id: "currier-2023",
    shortTitle: "Currier et al. (2023) · Netzwerk-Meta-Analyse",
    authors: "Currier BS, Mcleod JC, Banfield L, Beyene J, Welton NJ, D'Souza AC, et al.",
    year: 2023,
    journal: "British Journal of Sports Medicine",
    pmid: "37414459",
    url: "https://pubmed.ncbi.nlm.nih.gov/37414459/",
    evidenceType: "Meta-Analyse",
    summaryDe:
      "Bayes'sche Netzwerk-Meta-Analyse über Widerstandstrainings-Parameter: Höhere Lasten (> 80 % 1RM) maximieren die Maximalkraft, während mehrfache Sätze pro Übung (statt 1 Satz) das Muskelwachstum über verschiedene Lastbereiche (moderat bis hoch) zuverlässig steigern.",
    keyFindingsDe: [
      "Muskelhypertrophie lässt sich sowohl mit moderaten als auch höheren Lasten erzielen, sofern mehrere Sätze pro Übung sauber und fordernd ausgeführt werden.",
      "Maximalkraft profitiert deutlich von höheren relativen Lasten (> 80 % 1RM).",
      "Die wöchentliche Trainingsfrequenz wirkt primär über das insgesamt akkumulierte Satzvolumen.",
    ],
  },
  {
    id: "pelland-2026",
    shortTitle: "Pelland et al. (2026) · Volumen- & Frequenz-Meta-Regression",
    authors: "Pelland JC, Remmert JF, Robinson ZP, Hinson SR, Zourdos MC",
    year: 2026,
    journal: "Sports Medicine",
    pmid: "41343037",
    url: "https://pubmed.ncbi.nlm.nih.gov/41343037/",
    evidenceType: "Meta-Analyse",
    summaryDe:
      "Mehrebenen-Meta-Regression zur Dosis-Wirkungs-Beziehung von wöchentlichem Satzvolumen und Trainingsfrequenz für Muskelhypertrophie und Kraftzuwachs.",
    keyFindingsDe: [
      "Mit steigendem wöchentlichem Satzvolumen wächst die Hypertrophie mit abnehmendem Grenznutzen – unbegrenzte Satzmengen sind ineffizient.",
      "Für Kraft flacht der Zusatznutzen höherer Satzvolumina früher ab als für Hypertrophie.",
      "Die Verteilung des Wochenvolumens auf 2+ Einheiten verbessert Qualität und Erholung pro Satz.",
    ],
  },
  {
    id: "schoenfeld-2017",
    shortTitle: "Schoenfeld, Ogborn & Krieger (2017) · Wochenvolumen-Dosis",
    authors: "Schoenfeld BJ, Ogborn D, Krieger JW",
    year: 2017,
    journal: "Journal of Sports Sciences",
    pmid: "27433992",
    url: "https://pubmed.ncbi.nlm.nih.gov/27433992/",
    evidenceType: "Meta-Analyse",
    summaryDe:
      "Systematische Auswertung zur Wirkung des wöchentlichen Satzvolumens pro Muskelgruppe: Höheres Wochenvolumen (10+ Arbeitssätze vs. < 5 Sätze/Woche) geht mit größerem Muskelaufbau einher.",
    keyFindingsDe: [
      "Mindestens ~10 qualitativ hochwertige Arbeitssätze pro Muskelgruppe/Woche schneiden für Muskelaufbau signifikant besser ab als sehr niedrige Volumina (< 5 Sätze).",
      "Direkt isolierte sowie mehrgelenkige Belastungen sollten realistisch bilanziert werden, um Überlastung zu vermeiden.",
    ],
  },
  {
    id: "kassiano-2022",
    shortTitle: "Kassiano et al. (2022) · Gezielte Übungsvariation",
    authors: "Kassiano W, Nunes JP, Costa B, Ribeiro AS, Schoenfeld BJ, Cyrino ES",
    year: 2022,
    journal: "Journal of Strength and Conditioning Research",
    pmid: "35438660",
    url: "https://pubmed.ncbi.nlm.nih.gov/35438660/",
    evidenceType: "Systematisches Review",
    summaryDe:
      "Systematische Untersuchung zur Übungsvariation: Geplante Variation über unterschiedliche Gelenkwinkel und Kraftkurven fördert regionale Muskelanpassungen, während zufälliges ständiges Durchwechseln („Muscle Confusion“) Fortschritt bremst.",
    keyFindingsDe: [
      "Stabil bleibende Kernübungen über mehrere Wochen erlauben messbare Progression.",
      "Gezielte Ergänzung verschiedener Winkel (z. B. Flach- + Schrägbank, gedehnte Position) unterstützt ausgewogene Muskelentwicklung.",
      "Zufälliges wöchentliches Übungs-Chaos ohne Tracking behindert motorisches Lernen und Kraftsteigerung.",
    ],
  },
  {
    id: "acsm-phillips-2026",
    shortTitle: "ACSM Consensus (Phillips et al., 2026) · 137 Reviews",
    authors: "Phillips SM, et al. (American College of Sports Medicine Consensus Statement)",
    year: 2026,
    journal: "Medicine & Science in Sports & Exercise",
    url: "https://journals.lww.com/acsm-msse/fulltext/2026/04000/",
    evidenceType: "Konsensus-Statement",
    summaryDe:
      "Umfassende Auswertung von 137 systematischen Reviews (> 30.000 Teilnehmende): Konstanz, progressives Überlasten und ausreichendes Wochenvolumen sind die Haupttreiber – nicht komplizierte Spezialübungen. EMG-Daten allein beweisen keine überlegene Hypertrophie.",
    keyFindingsDe: [
      "Regelmäßiges Training und schrittweise Progression schlagen komplexe oder wechselnde Übungsspielereien.",
      "Für Hypertrophie zählen ausreichendes Volumen (~10–20 Sätze/Woche je Muskelgruppe) und Nähe zum Muskelversagen (1–3 RIR).",
      "Akute EMG-Aktivierung misst elektrische Aktivität eines Moments, beweist allein aber kein langfristig höheres Muskelwachstum.",
    ],
  },
  {
    id: "morton-2018",
    shortTitle: "Morton et al. (2018) · Protein & Muskelaufbau",
    authors: "Morton RW, Murphy KT, McKellar SR, Schoenfeld BJ, Henselmans M, Helms E, et al.",
    year: 2018,
    journal: "British Journal of Sports Medicine",
    pmid: "28698222",
    url: "https://pubmed.ncbi.nlm.nih.gov/28698222/",
    evidenceType: "Meta-Analyse",
    summaryDe:
      "Meta-Analyse aus 49 randomisierten Studien (n = 1.863): Proteinzufuhr unterstützt krafttrainingsinduzierten Muskelaufbau mit einem Plateau im Bereich um ca. 1,62 g/kg/Tag (oberes 95-%-Konfidenzintervall ~2,2 g/kg/Tag).",
    keyFindingsDe: [
      "Über ~1,6–2,2 g/kg/Tag hinaus flacht der Zusatznutzen für reinen Muskelaufbau bei gesunden Erwachsenen ab.",
      "Ausreichende Gesamtzufuhr über den Tag schlägt exaktes Minuten-Timing.",
    ],
  },
];

export const STUDY_BY_ID = new Map(SCIENTIFIC_STUDIES.map((s) => [s.id, s]));

export const TRAINING_SCIENCE_RULES = {
  hypertrophyVolumePerMuscleAdult: "10–18 effektive Arbeitssätze pro großer Muskelgruppe/Woche (Schoenfeld et al., 2017; Pelland et al., 2026)",
  hypertrophyRirRange: "1–3 RIR (Wiederholungen in Reserve) in Arbeitssätzen; technisches Versagen statt erzwungenem Formverlust",
  strengthLoadGuidance: "Für Maximalkraft-Fokus primär 3–6 Wdh. bei höherer relativer Last (> 80 % 1RM; Currier et al., 2023)",
  variationRule: "Kernübungen 6–12 Wochen stabil tracken; regionale Variation nur gezielt über Winkel/Kraftkurve einsetzen (Kassiano et al., 2022)",
  emgGuardrail: "EMG-Werte liefern nur biomechanische Hinweise zur akuten Muskelaktivierung und belegen allein niemals ein überlegenes Langzeit-Muskelwachstum.",
  minorsSafetyGuardrail:
    "Bei Personen unter 18 Jahren gelten konservative Leitplanken: maximal ~6–10 Arbeitssätze pro Muskelgruppe/Woche, Fokus auf saubere Bewegungsausführung (2–3 RIR), kein Maximalversuch und keine aggressiven Kalorien- oder Supplement-Vorgaben.",
} as const;
