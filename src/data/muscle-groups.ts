import type { HypertrophyEnvironmentId, MuscleGroupMeta, SubMuscleGroupId } from "../types/fitness";

export const HYPERTROPHY_ENVIRONMENTS: Array<{
  id: HypertrophyEnvironmentId;
  shortCode: string;
  label: string;
  description: string;
}> = [
  {
    id: "A_gym_machines",
    shortCode: "A",
    label: "Fitnessstudio · Maschinen & Kabel",
    description: "Geführte Bahnen, hohe Stabilität und sehr gleichmäßige Widerstandskurven.",
  },
  {
    id: "B_gym_free_weights",
    shortCode: "B",
    label: "Fitnessstudio · Freie Gewichte",
    description: "Langhanteln, Bänke, Racks und freie Zugstationen mit hoher Gesamtlast.",
  },
  {
    id: "C_home_dumbbells",
    shortCode: "C",
    label: "Home-Gym · Kurzhanteln & Bank",
    description: "Kompakte freie Gewichte für zuhause mit unilateraler Vielseitigkeit.",
  },
  {
    id: "D_resistance_bands",
    shortCode: "D",
    label: "Widerstandsbänder",
    description: "Mobiler elastischer Widerstand – ansteigendes Spannungsprofil nahe der Endkontraktion.",
  },
  {
    id: "E_bodyweight",
    shortCode: "E",
    label: "Körpergewicht (ohne Zusatzgerät)",
    description: "Eigengewichtsübungen über Hebelveränderung, Tempo und unilaterale Varianten.",
  },
];

export const SUB_MUSCLE_GROUPS: MuscleGroupMeta[] = [
  // Brust
  {
    id: "chest_overall",
    macroArea: "Brust",
    label: "Gesamte Brust",
    anatomyNote: "Pectoralis major gesamt – horizontale Adduktion und Druckbewegungen.",
    weeklySetsOptimalAdult: "10–16 Sätze/Woche",
    weeklySetsMinorMax: "6–9 Sätze/Woche",
  },
  {
    id: "chest_upper",
    macroArea: "Brust",
    label: "Oberer Brustbereich",
    anatomyNote: "Pars clavicularis – profitiert von ~25–35° Schrägwinkel und Armführung nach innen-oben.",
    weeklySetsOptimalAdult: "4–8 direkte Sätze/Woche",
    weeklySetsMinorMax: "3–4 Sätze/Woche",
  },
  {
    id: "chest_mid",
    macroArea: "Brust",
    label: "Mittlerer Brustbereich",
    anatomyNote: "Pars sternocostalis – horizontale Druck- und gestreckte Fly-Bewegungen.",
    weeklySetsOptimalAdult: "6–10 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  // Rücken
  {
    id: "back_lat",
    macroArea: "Rücken",
    label: "Latissimus",
    anatomyNote: "Latissimus dorsi – Schulteradduktion (breiter Zug) und eng geführte Schulterstreckung.",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "5–8 Sätze/Woche",
  },
  {
    id: "back_upper",
    macroArea: "Rücken",
    label: "Oberer Rücken",
    anatomyNote: "Rhomboiden, Teres major & mittlerer Trapezius – horizontales Rudern mit Schulterblattbewegung.",
    weeklySetsOptimalAdult: "6–12 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  {
    id: "back_traps",
    macroArea: "Rücken",
    label: "Trapez",
    anatomyNote: "Pars descendens & transversa – Schultergürtelhebung und Retraktion unter Last.",
    weeklySetsOptimalAdult: "4–8 direkte Sätze/Woche",
    weeklySetsMinorMax: "2–4 Sätze/Woche",
  },
  {
    id: "back_erectors",
    macroArea: "Rücken",
    label: "Rückenstrecker",
    anatomyNote: "Erector spinae – isometrische und dynamische Wirbelsäulen- und Hüftstreckung.",
    weeklySetsOptimalAdult: "4–8 Sätze/Woche",
    weeklySetsMinorMax: "3–5 Sätze/Woche",
  },
  // Schultern
  {
    id: "shoulders_front",
    macroArea: "Schultern",
    label: "Vordere Schulter",
    anatomyNote: "Deltoideus anterior – wird bereits stark bei Brustdrückübungen mittrainiert.",
    weeklySetsOptimalAdult: "4–8 gezielte Sätze/Woche",
    weeklySetsMinorMax: "2–4 Sätze/Woche",
  },
  {
    id: "shoulders_side",
    macroArea: "Schultern",
    label: "Seitliche Schulter",
    anatomyNote: "Deltoideus lateralis – Abduktion des Arms in der Skapulaebene, braucht direktes Volumen.",
    weeklySetsOptimalAdult: "10–18 Sätze/Woche",
    weeklySetsMinorMax: "6–8 Sätze/Woche",
  },
  {
    id: "shoulders_rear",
    macroArea: "Schultern",
    label: "Hintere Schulter",
    anatomyNote: "Deltoideus posterior – horizontale Abduktion und Außenrotation ohne Ausweichschwung.",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  // Arme
  {
    id: "arms_biceps",
    macroArea: "Arme",
    label: "Bizeps",
    anatomyNote: "Biceps brachii & Brachialis – Ellenbogenbeugung mit voller Streckung in der Ausgangslage.",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  {
    id: "arms_triceps",
    macroArea: "Arme",
    label: "Trizeps",
    anatomyNote: "Caput longum, laterale & mediale – Streckung mit Arm neben und über dem Körper.",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  {
    id: "arms_forearms",
    macroArea: "Arme",
    label: "Unterarme",
    anatomyNote: "Brachioradialis, Handgelenksbeuger/-strecker – Griffkraft und isolierte Flexion.",
    weeklySetsOptimalAdult: "4–8 direkte Sätze/Woche",
    weeklySetsMinorMax: "2–4 Sätze/Woche",
  },
  // Beine
  {
    id: "legs_quads",
    macroArea: "Beine",
    label: "Quadrizeps",
    anatomyNote: "Vierköpfiger Oberschenkelstrecker – maximale Kniebeugung unter kontrollierter Last.",
    weeklySetsOptimalAdult: "10–16 Sätze/Woche",
    weeklySetsMinorMax: "6–9 Sätze/Woche",
  },
  {
    id: "legs_hamstrings",
    macroArea: "Beine",
    label: "Beinbeuger",
    anatomyNote: "Ischiocrurale Muskulatur – braucht sowohl Hüftstreckung (RDL) als auch Kniebeugung (Curl).",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "4–7 Sätze/Woche",
  },
  {
    id: "legs_glutes",
    macroArea: "Beine",
    label: "Gesäß",
    anatomyNote: "Gluteus maximus & medius – tiefe Hüftstreckung und Endkontraktion.",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "5–8 Sätze/Woche",
  },
  {
    id: "legs_calves",
    macroArea: "Beine",
    label: "Waden",
    anatomyNote: "Gastrocnemius (gestrecktes Knie) & Soleus – tiefe Dehnung unten mit kurzer Pause.",
    weeklySetsOptimalAdult: "8–14 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  // Bauch
  {
    id: "core_rectus",
    macroArea: "Bauch",
    label: "Gerader Bauchmuskel",
    anatomyNote: "Rectus abdominis – aktive Wirbelsäulenbeugung (Brustbein zu Becken) statt reinem Hüftbeugen.",
    weeklySetsOptimalAdult: "6–12 Sätze/Woche",
    weeklySetsMinorMax: "4–6 Sätze/Woche",
  },
  {
    id: "core_obliques",
    macroArea: "Bauch",
    label: "Schräge Bauchmuskeln",
    anatomyNote: "Obliquus externus/internus – Anti-Rotation, Anti-Lateralflexion und kontrollierte Rotation.",
    weeklySetsOptimalAdult: "4–8 Sätze/Woche",
    weeklySetsMinorMax: "3–5 Sätze/Woche",
  },
  {
    id: "core_deep",
    macroArea: "Bauch",
    label: "Tiefe Rumpfmuskulatur",
    anatomyNote: "Transversus abdominis & Rumpfstabilisatoren – Bracing gegen Extension und Rotation.",
    weeklySetsOptimalAdult: "4–8 Sätze/Woche",
    weeklySetsMinorMax: "3–5 Sätze/Woche",
  },
];

export const SUB_MUSCLE_BY_ID = new Map(SUB_MUSCLE_GROUPS.map((m) => [m.id, m]));

export const MACRO_AREAS: Array<MuscleGroupMeta["macroArea"]> = [
  "Brust",
  "Rücken",
  "Schultern",
  "Arme",
  "Beine",
  "Bauch",
];

export function mapMuscleNameToSubIds(muscleName: string): SubMuscleGroupId[] {
  const lower = muscleName.toLowerCase();
  if (/ober.*brust|incline|schräg/.test(lower)) return ["chest_upper"];
  if (/brust|chest|pec/.test(lower)) return ["chest_overall", "chest_mid", "chest_upper"];
  if (/lat/.test(lower)) return ["back_lat"];
  if (/trapez|nacken/.test(lower)) return ["back_traps"];
  if (/unter.*rücken|rückenstrecker|erector/.test(lower)) return ["back_erectors"];
  if (/rücken|back/.test(lower)) return ["back_lat", "back_upper"];
  if (/seit.*schulter/.test(lower)) return ["shoulders_side"];
  if (/hinter.*schulter/.test(lower)) return ["shoulders_rear"];
  if (/schulter|deltoid/.test(lower)) return ["shoulders_front", "shoulders_side", "shoulders_rear"];
  if (/bizeps/.test(lower)) return ["arms_biceps"];
  if (/trizeps/.test(lower)) return ["arms_triceps"];
  if (/unterarm/.test(lower)) return ["arms_forearms"];
  if (/arme/.test(lower)) return ["arms_biceps", "arms_triceps"];
  if (/quadrizeps|oberschenkel vorn/.test(lower)) return ["legs_quads"];
  if (/beinbeuger|hinter.*oberschenkel/.test(lower)) return ["legs_hamstrings"];
  if (/gesäß|glute|po/.test(lower)) return ["legs_glutes"];
  if (/wade/.test(lower)) return ["legs_calves"];
  if (/bein|leg/.test(lower)) return ["legs_quads", "legs_hamstrings", "legs_glutes", "legs_calves"];
  if (/bauch|core|rumpf/.test(lower)) return ["core_rectus", "core_obliques", "core_deep"];
  return [];
}
