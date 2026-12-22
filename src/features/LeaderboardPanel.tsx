import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, EmptyState, SegmentedControl, Separator, Switch } from "@lenso/ui";
import { RefreshCw, Shield, Trophy } from "lucide-react";
import { auth } from "@/src/lib/firebase";
import type {
  AppState,
  LeaderboardEntry,
  LeaderboardSeason,
} from "@/src/types/fitness";
import {
  getIsoWeekKey,
  getLeagueForXp,
  LEAGUES,
  XP_RULES_SUMMARY,
} from "@/src/lib/science-and-xp";

interface LeaderboardPanelProps {
  state: AppState;
  isDemo: boolean;
  onUpdateProfile: (patch: Partial<AppState["profile"]>) => void;
}

type BoardTab = "weekly" | "alltime" | "rules";

export function LeaderboardPanel({
  state,
  isDemo,
  onUpdateProfile,
}: LeaderboardPanelProps) {
  const [boardTab, setBoardTab] = useState<BoardTab>("weekly");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isAdminView, setIsAdminView] = useState(false);
  const [adminFilter, setAdminFilter] = useState<"all" | "bots" | "humans">("all");
  const [joinedTodayCount, setJoinedTodayCount] = useState(0);
  const [weekKey, setWeekKey] = useState(() => getIsoWeekKey());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllLeaderboard, setShowAllLeaderboard] = useState(false);

  const totalXp = state.profile.xp || 0;
  const currentWeekKey = getIsoWeekKey();
  const weeklyXp =
    state.profile.weeklyXpKey === currentWeekKey
      ? state.profile.weeklyXp || 0
      : 0;
  const leagueInfo = getLeagueForXp(totalXp);
  const sharePublic = state.profile.sharePublicLeaderboard !== false;

  const loadBoard = useCallback(async (season: LeaderboardSeason) => {
    setLoading(true);
    setError(null);
    try {
      const headers: Record<string, string> = {};
      if (!isDemo && auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken().catch(() => null);
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      }
      const resp = await fetch(`/api/leaderboard?season=${season}`, { headers });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || "Rangliste konnte nicht geladen werden.");
        return;
      }
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setIsAdminView(Boolean(data.isAdminView));
      setJoinedTodayCount(Number(data.joinedTodayCount || 0));
      if (typeof data.weekKey === "string") setWeekKey(data.weekKey);
    } catch {
      setError("Keine Verbindung zur Rangliste. Bitte versuche es später erneut.");
    } finally {
      setLoading(false);
    }
  }, [isDemo]);

  useEffect(() => {
    if (boardTab === "weekly" || boardTab === "alltime") {
      void loadBoard(boardTab);
    }
  }, [boardTab, loadBoard]);

  const rankedEntries = useMemo(() => {
    const season: LeaderboardSeason = boardTab === "alltime" ? "alltime" : "weekly";
    const list: LeaderboardEntry[] = [...entries];

    if (sharePublic) {
      const completedCount = state.workouts.filter((w) => w.status === "completed").length;
      const activeDays = new Set(
        state.workouts.filter((w) => w.status === "completed").map((w) => w.dateKey)
      ).size;
      list.push({
        id: state.profile.uid,
        displayName: state.profile.displayName || "Du",
        weeklyXp,
        totalXp,
        league: leagueInfo.league.id,
        workoutsCount: completedCount,
        activeDays,
        joinedAtIso: new Date().toISOString(),
        joinedLabel: "Du",
        isCurrentUser: true,
      });
    }

    const filtered = isAdminView
      ? list.filter((e) => {
          if (adminFilter === "bots") return e.isBot === true;
          if (adminFilter === "humans") return e.isBot !== true;
          return true;
        })
      : list;

    filtered.sort((a, b) =>
      season === "weekly"
        ? b.weeklyXp - a.weeklyXp || b.totalXp - a.totalXp
        : b.totalXp - a.totalXp || b.weeklyXp - a.weeklyXp
    );

    return filtered;
  }, [entries, boardTab, sharePublic, state.profile.uid, state.profile.displayName, state.workouts, weeklyXp, totalXp, leagueInfo.league.id, isAdminView, adminFilter]);

  const myRank = rankedEntries.findIndex((e) => e.isCurrentUser) + 1;
  const leagueCssColor = `var(--league-${leagueInfo.league.id})`;

  return (
    <div className="space-y-4">
      {/* User League Hero Card */}
      <Card style={{ padding: "20px" }}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[var(--form-ink-tertiary)]">
              <Trophy className="h-3.5 w-3.5" style={{ color: leagueCssColor }} aria-hidden="true" />
              <span>Deine aktuelle Liga · {weekKey}</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--form-ink-primary)]">
                {leagueInfo.league.label}
              </h2>
              {myRank > 0 && (
                <span className="text-sm font-medium text-[var(--form-accent)] tabular-nums">
                  Platz #{myRank}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-left sm:text-right tabular-nums">
            <div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Diese Woche</div>
              <div className="text-lg font-semibold">{weeklyXp.toLocaleString("de-DE")} XP</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--form-ink-tertiary)]">Gesamt</div>
              <div className="text-lg font-semibold">{totalXp.toLocaleString("de-DE")} XP</div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--form-ink-secondary)]">
            <span>
              {leagueInfo.nextLeague
                ? `Nächste Liga: ${leagueInfo.nextLeague.label}`
                : "Höchste Liga erreicht"}
            </span>
            <span className="tabular-nums">
              {leagueInfo.nextLeague
                ? `noch ${leagueInfo.xpToNext.toLocaleString("de-DE")} XP`
                : "100 %"}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--form-surface-2)]">
            <div
              className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
              style={{
                width: `${leagueInfo.progressPct}%`,
                backgroundColor: leagueCssColor,
              }}
            />
          </div>
        </div>

        <div className="mt-4">
          <Separator />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 text-xs">
          <span className="text-[var(--form-ink-secondary)]">
            Im öffentlichen Leaderboard erscheinen (nur Name, Liga & XP)
          </span>
          <Switch
            checked={sharePublic}
            onCheckedChange={(v: boolean) => onUpdateProfile({ sharePublicLeaderboard: v })}
            aria-label="Im öffentlichen Leaderboard erscheinen"
          >
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch>
        </div>
      </Card>

      {/* Season & Rules Switcher */}
      <SegmentedControl
        aria-label="Leaderboard-Ansicht"
        value={boardTab}
        onValueChange={(v) => setBoardTab(v as BoardTab)}
        items={[
          { value: "weekly", label: "Woche" },
          { value: "alltime", label: "Gesamt" },
          { value: "rules", label: "Regeln" },
        ]}
      />

      {(boardTab === "weekly" || boardTab === "alltime") && (
        <Card style={{ padding: "20px" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold">
                {boardTab === "weekly" ? "Wöchentliche Rangliste" : "Gesamt-Rangliste"}
              </h3>
              <p className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                {joinedTodayCount > 0
                  ? `${joinedTodayCount} neue Profile heute dazugestoßen`
                  : "Aktualisiert sich laufend"}
                {boardTab === "weekly" ? " · Reset Montag 00:00 Uhr" : ""}
              </p>
            </div>
            <Button
              size="sm"
              variant="bordered"
              isLoading={loading}
              onClick={() => void loadBoard(boardTab)}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Aktualisieren
            </Button>
          </div>

          {isAdminView && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--form-accent)]/30 bg-[var(--form-accent)]/8 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--form-accent)]">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Admin-Sicht aktiv (Bot-Kennung nur für dich sichtbar)
              </span>
              <SegmentedControl
                size="sm"
                aria-label="Admin-Filter"
                value={adminFilter}
                onValueChange={(v) => setAdminFilter(v as "all" | "bots" | "humans")}
                items={[
                  { value: "all", label: "Alle" },
                  { value: "bots", label: "Bots" },
                  { value: "humans", label: "Echte" },
                ]}
              />
            </div>
          )}

          {error && (
            <div role="alert" className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
              {error}
            </div>
          )}

          <div className="mt-3 divide-y divide-[var(--form-border)]">
            {(showAllLeaderboard ? rankedEntries.slice(0, 30) : rankedEntries.slice(0, 5)).map((entry, idx) => {
              const leagueDef = LEAGUES.find((l) => l.id === entry.league) || LEAGUES[0];
              const xpVal = boardTab === "weekly" ? entry.weeklyXp : entry.totalXp;
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-3 py-3 text-sm ${
                    entry.isCurrentUser ? "rounded-xl bg-[var(--form-accent)]/10 px-3 -mx-3" : ""
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-7 shrink-0 text-center text-xs font-semibold tabular-nums text-[var(--form-ink-tertiary)]">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-medium text-[var(--form-ink-primary)]">
                        <span className="truncate">{entry.displayName}</span>
                        {entry.isCurrentUser && (
                          <span className="text-[11px] font-normal text-[var(--form-accent)]">
                            (Du)
                          </span>
                        )}
                        {isAdminView && entry.isBot && (
                          <span className="text-[11px] font-medium text-[var(--form-ink-tertiary)]">
                            · Bot
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                        <span className="font-medium" style={{ color: `var(--league-${leagueDef.id})` }}>
                          {leagueDef.label}
                        </span>
                        {" · "}
                        {entry.workoutsCount} Einh.
                        {" · "}
                        {entry.joinedLabel}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <div className="font-semibold text-[var(--form-ink-primary)]">
                      {xpVal.toLocaleString("de-DE")} XP
                    </div>
                  </div>
                </div>
              );
            })}

            {/* If user is outside top 5 and not showing all, show their row */}
            {!showAllLeaderboard && myRank > 5 && (() => {
              const myEntry = rankedEntries[myRank - 1];
              if (!myEntry) return null;
              const leagueDef = LEAGUES.find((l) => l.id === myEntry.league) || LEAGUES[0];
              const xpVal = boardTab === "weekly" ? myEntry.weeklyXp : myEntry.totalXp;
              return (
                <>
                  <div className="py-1 text-center text-xs text-[var(--form-ink-tertiary)]">···</div>
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--form-accent)]/10 px-3 py-3 text-sm -mx-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-7 shrink-0 text-center text-xs font-semibold tabular-nums text-[var(--form-accent)]">
                        {myRank}.
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-medium text-[var(--form-ink-primary)]">
                          <span className="truncate">{myEntry.displayName}</span>
                          <span className="text-[11px] font-normal text-[var(--form-accent)]">(Du)</span>
                        </div>
                        <div className="text-xs text-[var(--form-ink-tertiary)] tabular-nums">
                          <span className="font-medium" style={{ color: `var(--league-${leagueDef.id})` }}>
                            {leagueDef.label}
                          </span>
                          {" · "}
                          {myEntry.workoutsCount} Einh.
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums font-semibold text-[var(--form-ink-primary)]">
                      {xpVal.toLocaleString("de-DE")} XP
                    </div>
                  </div>
                </>
              );
            })()}

            {!loading && rankedEntries.length === 0 && (
              <div className="pt-3">
                <EmptyState>
                  <EmptyState.Content>
                    <EmptyState.Icon variant="circle">
                      <Trophy className="h-5 w-5" aria-hidden="true" />
                    </EmptyState.Icon>
                    <EmptyState.Message>
                      <EmptyState.Title>Keine Einträge</EmptyState.Title>
                      <EmptyState.Description>
                        In dieser Ansicht liegen aktuell keine Ranglisteneinträge vor.
                      </EmptyState.Description>
                    </EmptyState.Message>
                  </EmptyState.Content>
                </EmptyState>
              </div>
            )}
          </div>

          {rankedEntries.length > 5 && (
            <div className="mt-4 flex justify-center border-t border-[var(--form-border)] pt-3">
              <Button
                variant="bordered"
                size="sm"
                onClick={() => setShowAllLeaderboard(!showAllLeaderboard)}
              >
                {showAllLeaderboard ? "Auf Top 5 reduzieren" : `Vollständige Rangliste anzeigen (${Math.min(30, rankedEntries.length)} Plätze)`}
              </Button>
            </div>
          )}
        </Card>
      )}

      {boardTab === "rules" && (
        <div className="space-y-4">
          <Card style={{ padding: "20px" }}>
            <h3 className="text-base font-semibold">XP-Regeln & Fairness</h3>
            <p className="mt-1 text-xs text-[var(--form-ink-secondary)]">
              Maximal 225 XP pro Einheit – echte Konstanz und saubere Progression zählen mehr als reines Volumen.
            </p>
            <ul className="mt-3 divide-y divide-[var(--form-border)] text-sm">
              {XP_RULES_SUMMARY.map((rule) => (
                <li key={rule.title} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-medium text-[var(--form-ink-primary)]">{rule.title}</div>
                    <div className="text-xs text-[var(--form-ink-tertiary)]">{rule.note}</div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-[var(--form-accent)]">
                    {rule.points}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card style={{ padding: "20px" }}>
            <h3 className="text-base font-semibold">Ligen & Saison-Zyklus</h3>
            <ul className="mt-3 divide-y divide-[var(--form-border)] text-sm">
              {LEAGUES.map((l) => (
                <li key={l.id} className="flex items-center justify-between py-2.5">
                  <span className="font-medium" style={{ color: `var(--league-${l.id})` }}>
                    {l.label}
                  </span>
                  <span className="text-xs tabular-nums text-[var(--form-ink-secondary)]">
                    ab {l.minXp.toLocaleString("de-DE")} Gesamt-XP
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-[var(--form-ink-tertiary)]">
              Die Wochen-Rangliste startet jeden Montag um 00:00 Uhr neu. Deine Gesamt-XP und Liga bleiben erhalten. Körpergewicht, Mahlzeiten, Supplemente und Messwerte bleiben immer privat.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}

