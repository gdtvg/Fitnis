import { useState, type FormEvent } from "react";
import { Button, Card, EmptyState, ProgressBar } from "@lenso/ui";
import { Droplets, Plus, Trash2, Utensils } from "lucide-react";
import type {
  AppState,
  HydrationLog,
  NutritionLog,
  SupplementLog,
} from "@/src/types/fitness";
import { getDateKeyInTimezone } from "@/src/lib/fitness-math";

interface NutritionViewProps {
  state: AppState;
  onAddNutrition: (entry: NutritionLog) => void;
  onDeleteNutrition: (id: string) => void;
  onAddHydration: (entry: HydrationLog) => void;
  onDeleteHydration: (id: string) => void;
  onAddSupplement: (entry: SupplementLog) => void;
  onDeleteSupplement: (id: string) => void;
}

export function NutritionView({
  state,
  onAddNutrition,
  onDeleteNutrition,
  onAddHydration,
  onDeleteHydration,
  onAddSupplement,
  onDeleteSupplement,
}: NutritionViewProps) {
  const todayKey = getDateKeyInTimezone(new Date(), state.profile.timezone);
  const nowTime = new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: state.profile.timezone,
  }).format(new Date());

  const [mealName, setMealName] = useState("");
  const [protein, setProtein] = useState("");
  const [calories, setCalories] = useState("");
  const [isEstimate, setIsEstimate] = useState(true);

  const [waterMl, setWaterMl] = useState("500");
  const [waterLabel, setWaterLabel] = useState("Wasser");

  const [suppProduct, setSuppProduct] = useState("Kreatin-Monohydrat");
  const [suppAmount, setSuppAmount] = useState("");
  const [suppNote, setSuppNote] = useState("");

  const todayMeals = state.nutritionLogs.filter((n) => n.dateKey === todayKey);
  const todayWater = state.hydrationLogs.filter((h) => h.dateKey === todayKey);
  const todaySupps = state.supplementLogs.filter((s) => s.dateKey === todayKey);

  const totalProtein = todayMeals.reduce((sum, m) => sum + m.proteinGrams, 0);
  const totalCalories = todayMeals.reduce((sum, m) => sum + (m.calories || 0), 0);
  const totalWaterMl = todayWater.reduce((sum, h) => sum + h.amountMl, 0);

  const proteinPct = Math.min(100, Math.round((totalProtein / Math.max(1, state.profile.proteinGoalGrams)) * 100));
  const waterPct = Math.min(100, Math.round((totalWaterMl / Math.max(1, state.profile.hydrationGoalMl)) * 100));

  const handleMealSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = mealName.trim();
    const pVal = Number(protein.replace(",", "."));
    if (!cleaned || !Number.isFinite(pVal) || pVal < 0 || pVal > 400) return;
    onAddNutrition({
      id: `n-${Date.now().toString(36)}`,
      dateKey: todayKey,
      time: nowTime,
      name: cleaned,
      proteinGrams: Math.round(pVal * 10) / 10,
      calories: calories ? Math.max(0, Math.min(10000, Math.round(Number(calories)))) : undefined,
      isEstimate,
    });
    setMealName("");
    setProtein("");
    setCalories("");
  };

  const quickAddWater = (amount: number, label = "Wasser") => {
    onAddHydration({
      id: `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      dateKey: todayKey,
      time: nowTime,
      label,
      amountMl: amount,
    });
  };

  const handleWaterSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amount = Math.round(Number(waterMl));
    if (!Number.isFinite(amount) || amount < 10 || amount > 5000) return;
    quickAddWater(amount, waterLabel.trim() || "Wasser");
  };

  const handleSuppSubmit = (e: FormEvent) => {
    e.preventDefault();
    const prod = suppProduct.trim();
    const amt = suppAmount.trim();
    if (!prod || !amt) return;
    onAddSupplement({
      id: `s-${Date.now().toString(36)}`,
      dateKey: todayKey,
      time: nowTime,
      product: prod,
      amount: amt,
      note: suppNote.trim() || undefined,
    });
    setSuppAmount("");
    setSuppNote("");
  };

  const QUICK_PROTEIN_PRESETS = [
    { name: "Protein-Shake", protein: 30, kcal: 130 },
    { name: "Magerquark (250g)", protein: 30, kcal: 170 },
    { name: "Hähnchenbrust (150g)", protein: 45, kcal: 200 },
    { name: "3 Eier & Vollkornbrot", protein: 24, kcal: 320 },
    { name: "Linsen & Tofu", protein: 28, kcal: 280 },
    { name: "Dose Thunfisch", protein: 38, kcal: 180 },
  ];

  const handleApplyPreset = (preset: typeof QUICK_PROTEIN_PRESETS[number]) => {
    setMealName(preset.name);
    setProtein(String(preset.protein));
    setCalories(String(preset.kcal));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--form-ink-primary)]">
          Ernährung
        </h1>
        <p className="mt-1 text-sm text-[var(--form-ink-secondary)]">
          Fokus auf tägliches Protein- und Hydrationsziel · Schnellerfassung mit 1-Klick-Vorlagen
        </p>
      </div>

      {/* Daily Progress Overview */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card style={{ padding: "20px", height: "100%" }}>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Protein heute</span>
            <span className="text-sm font-semibold tabular-nums">
              {Math.round(totalProtein)} g / {state.profile.proteinGoalGrams} g
            </span>
          </div>
          <div className="mt-3">
            <ProgressBar value={proteinPct} aria-label={`Protein ${proteinPct}%`}>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
          {totalCalories > 0 && (
            <p className="mt-2 text-xs text-[var(--form-ink-tertiary)] tabular-nums">
              Erfasste Energie (optional): ca. {totalCalories} kcal
            </p>
          )}
        </Card>

        <Card style={{ padding: "20px", height: "100%" }}>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Wasser & Getränke</span>
            <span className="text-sm font-semibold tabular-nums">
              {(totalWaterMl / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 })} L /{" "}
              {(state.profile.hydrationGoalMl / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} L
            </span>
          </div>
          <div className="mt-3">
            <ProgressBar value={waterPct} aria-label={`Trinkmenge ${waterPct}%`}>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="bordered" onClick={() => quickAddWater(250)}>
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" /> +250 ml Glas
            </Button>
            <Button size="sm" variant="bordered" onClick={() => quickAddWater(500)}>
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" /> +500 ml Shaker
            </Button>
            <Button size="sm" variant="bordered" onClick={() => quickAddWater(750)}>
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" /> +750 ml Flasche
            </Button>
          </div>
        </Card>
      </div>

      {/* Meals Section with 1-Tap Quick Presets */}
      <Card style={{ padding: "20px" }}>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-[var(--form-ink-primary)]">
            Mahlzeit erfassen
          </h2>
          <span className="text-xs text-[var(--form-ink-tertiary)]">
            Tipp: Wähle eine Schnellauswahl oder tippe frei ein
          </span>
        </div>

        {/* 1-Tap Quick Chips */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_PROTEIN_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => handleApplyPreset(p)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-[var(--form-border)] bg-[var(--form-surface-2)] px-2.5 text-xs text-[var(--form-ink-secondary)] transition-colors hover:border-[var(--form-accent)] hover:text-[var(--form-ink-primary)]"
            >
              <span>{p.name}</span>
              <span className="font-semibold text-[var(--form-accent)] tabular-nums">+{p.protein}g</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleMealSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <input
            type="text"
            required
            maxLength={120}
            value={mealName}
            onChange={(e) => setMealName(e.target.value)}
            placeholder="Mahlzeit oder Lebensmittel"
            aria-label="Mahlzeit"
            className="form-input sm:col-span-5"
          />
          <input
            type="number"
            required
            min={0}
            max={400}
            step="0.5"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            placeholder="Protein (g)"
            aria-label="Protein in Gramm"
            className="form-input px-3 tabular-nums sm:col-span-2"
          />
          <input
            type="number"
            min={0}
            max={10000}
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            placeholder="kcal (opt.)"
            aria-label="Kalorien optional"
            className="form-input px-3 tabular-nums sm:col-span-2"
          />
          <div className="flex items-stretch sm:col-span-3">
            <Button type="submit" variant="prominent" fullWidth style={{ height: "44px" }}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Eintragen
            </Button>
          </div>
        </form>
        <label className="mt-3 inline-flex items-center gap-2 text-xs text-[var(--form-ink-secondary)]">
          <input
            type="checkbox"
            checked={isEstimate}
            onChange={(e) => setIsEstimate(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--form-accent)]"
          />
          Als Schätzung kennzeichnen
        </label>

        {todayMeals.length === 0 ? (
          <div className="mt-4">
            <EmptyState>
              <EmptyState.Content>
                <EmptyState.Icon variant="circle">
                  <Utensils className="h-5 w-5" aria-hidden="true" />
                </EmptyState.Icon>
                <EmptyState.Message>
                  <EmptyState.Title>Heute noch keine Mahlzeiten</EmptyState.Title>
                  <EmptyState.Description>
                    Trage oben deine erste Mahlzeit oder Proteinquelle ein.
                  </EmptyState.Description>
                </EmptyState.Message>
              </EmptyState.Content>
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--form-border)] text-sm">
            {todayMeals.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-medium">{m.name}</div>
                  <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                    {m.time}
                    {m.isEstimate ? " · Schätzung" : " · Eigener Wert"}
                    {m.calories ? ` · ${m.calories} kcal` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums">{m.proteinGrams} g P</span>
                  <button
                    type="button"
                    aria-label={`${m.name} löschen`}
                    onClick={() => onDeleteNutrition(m.id)}
                    className="p-2 text-[var(--form-ink-tertiary)] hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Hydration & Supplement Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card style={{ padding: "20px", height: "100%" }}>
          <h2 className="text-base font-semibold">Getränkeprotokoll</h2>
          <form onSubmit={handleWaterSubmit} className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              maxLength={80}
              value={waterLabel}
              onChange={(e) => setWaterLabel(e.target.value)}
              placeholder="Getränk"
              aria-label="Getränk"
              className="form-input min-w-[140px] flex-1 px-3"
            />
            <div className="relative flex items-center">
              <input
                type="number"
                min={10}
                max={5000}
                value={waterMl}
                onChange={(e) => setWaterMl(e.target.value)}
                aria-label="Menge in Milliliter"
                className="form-input w-24 pl-3 pr-8 tabular-nums"
              />
              <span className="pointer-events-none absolute right-2.5 text-xs text-[var(--form-ink-tertiary)]">ml</span>
            </div>
            <Button type="submit" variant="bordered" style={{ height: "44px" }}>
              Loggen
            </Button>
          </form>
          <ul className="mt-4 divide-y divide-[var(--form-border)] text-sm">
            {todayWater.map((h) => (
              <li key={h.id} className="flex items-center justify-between py-2.5">
                <span className="text-[var(--form-ink-secondary)]">
                  {h.label} <span className="text-xs text-[var(--form-ink-tertiary)]">· {h.time}</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-medium tabular-nums">{h.amountMl} ml</span>
                  <button
                    type="button"
                    aria-label={`${h.label} ${h.amountMl} ml löschen`}
                    onClick={() => onDeleteHydration(h.id)}
                    className="p-1.5 text-[var(--form-ink-tertiary)] hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card style={{ padding: "20px", height: "100%" }}>
          <h2 className="text-base font-semibold">Kreatin & Supplement-Protokoll</h2>
          <p className="mt-1 text-xs text-[var(--form-ink-tertiary)]">
            Reines Einnahmeprotokoll nach deinen eigenen Angaben. Keine automatischen Dosierungsempfehlungen.
          </p>
          <form onSubmit={handleSuppSubmit} className="mt-3 space-y-2.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                maxLength={80}
                value={suppProduct}
                onChange={(e) => setSuppProduct(e.target.value)}
                placeholder="Produktname"
                aria-label="Produktname"
                className="form-input px-3"
              />
              <input
                type="text"
                required
                maxLength={40}
                value={suppAmount}
                onChange={(e) => setSuppAmount(e.target.value)}
                placeholder="Eigene Menge (z. B. 1 Messlöffel)"
                aria-label="Eigene Menge"
                className="form-input px-3"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={300}
                value={suppNote}
                onChange={(e) => setSuppNote(e.target.value)}
                placeholder="Optionale Notiz"
                aria-label="Notiz"
                className="form-input flex-1 px-3"
              />
              <Button type="submit" variant="bordered" style={{ height: "44px" }}>
                Loggen
              </Button>
            </div>
          </form>

          <ul className="mt-4 divide-y divide-[var(--form-border)] text-sm">
            {todaySupps.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                <div>
                  <div className="font-medium">{s.product}</div>
                  <div className="text-xs text-[var(--form-ink-tertiary)]">
                    {s.amount} · {s.time}
                    {s.note ? ` · ${s.note}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`${s.product} löschen`}
                  onClick={() => onDeleteSupplement(s.id)}
                  className="p-1.5 text-[var(--form-ink-tertiary)] hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

