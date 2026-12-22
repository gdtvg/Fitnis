import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBestRecordMap,
  buildPrCheerText,
  calculateEnhancedWorkoutXp,
  calculateMuscleGainProjection,
  calculateScientificProtein,
  calculateStrengthPercent,
  detectPersonalRecord,
  generateScheduledLeaderboardBots,
  getIsoWeekKey,
  getLeagueForXp,
} from "./science-and-xp";

test("leagues map XP cleanly with progress percentage", () => {
  assert.equal(getLeagueForXp(0).league.id, "bronze");
  assert.equal(getLeagueForXp(400).league.id, "silver");
  assert.equal(getLeagueForXp(1500).league.id, "gold");
  assert.equal(getLeagueForXp(5000).league.id, "diamond");
  assert.equal(getLeagueForXp(5000).nextLeague, null);
  assert.equal(getLeagueForXp(5000).progressPct, 100);
});

test("enhanced XP awards PR and streak bonuses with strict anti-spam cap", () => {
  const normal = calculateEnhancedWorkoutXp({
    totalSets: 10,
    durationSeconds: 1800,
    prCount: 1,
    streakDays: 4,
  });
  assert.equal(normal.total, 30 + 40 + 10 + 35 + 10);

  const spam = calculateEnhancedWorkoutXp({
    totalSets: 100,
    durationSeconds: 36000,
    prCount: 10,
    streakDays: 30,
    hitWeeklyPlanGoal: true,
  });
  assert.equal(spam.total, 225);
});

test("PR detection identifies new weight records and builds German cheer text", () => {
  const best = buildBestRecordMap([
    {
      id: "w1",
      title: "Arme",
      dateKey: "2026-12-01",
      durationSeconds: 2400,
      totalSets: 3,
      totalVolumeKg: 1050,
      status: "completed",
      createdAt: "2026-12-01T18:00:00Z",
      exercises: [
        {
          exerciseId: "preacher-curl",
          name: "Preacher Curls",
          sets: [{ id: "s1", reps: 10, weightKg: 35, done: true }],
        },
      ],
    },
  ]);

  const notPr = detectPersonalRecord("preacher-curl", "Preacher Curls", 30, 8, best, "kg");
  assert.equal(notPr, null);

  const pr = detectPersonalRecord("preacher-curl", "Preacher Curls", 40, 8, best, "kg");
  assert.ok(pr);
  assert.match(pr.cheerText, /40 Kilo/);
  assert.match(pr.cheerText, /Preacher Curls/);
  assert.match(buildPrCheerText("Preacher Curls", 40, 8, "kg"), /Herzlichen Glückwunsch/);
});

test("scientific protein calculation reflects Morton 2018 plateau and 2.7 g/kg comparison", () => {
  const res = calculateScientificProtein({
    weightKg: 80,
    goal: "muscle_gain",
    customPerKg: 2.7,
  });
  assert.equal(res.optimalGrams, 130);
  assert.equal(res.comparison27Grams, 215);
  assert.ok(res.efficiencyPct >= 98);
  assert.match(res.note, /Morton et al\., 2018/);
});

test("muscle-gain projection handles optional creatine and minor safety guardrail", () => {
  const base = calculateMuscleGainProjection({
    experience: "Einsteiger",
    consistencyPct: 85,
    proteinEfficiencyPct: 95,
    takesCreatine: false,
    age: 24,
  });
  const withCreatine = calculateMuscleGainProjection({
    experience: "Einsteiger",
    consistencyPct: 85,
    proteinEfficiencyPct: 95,
    takesCreatine: true,
    age: 24,
  });
  assert.ok(withCreatine.yearlyHighKg >= base.yearlyHighKg);
  assert.ok(withCreatine.creatineWaterHighKg > 0);

  const minor = calculateMuscleGainProjection({
    experience: "Einsteiger",
    consistencyPct: 80,
    proteinEfficiencyPct: 95,
    takesCreatine: true,
    age: 15,
  });
  assert.equal(minor.creatineWaterHighKg, 0);
});

test("strength percentage computes conservative 1RM ratio and tier", () => {
  const curl = calculateStrengthPercent({
    exerciseName: "Preacher Curls",
    weightKg: 40,
    reps: 6,
    bodyWeightKg: 80,
  });
  assert.ok(curl.percent >= 80 && curl.percent <= 100);
  assert.ok(curl.nextMilestoneKg > 40);
});

test("scheduled leaderboard bots only appear once join time has passed and grow deterministically", () => {
  const now = new Date("2026-12-22T18:00:00Z");
  const bots = generateScheduledLeaderboardBots(now);
  assert.ok(bots.length > 20);
  assert.ok(bots.every((b) => new Date(b.joinedAtIso).getTime() <= now.getTime()));
  assert.ok(bots.every((b) => b.isBot === true));

  const sameBots = generateScheduledLeaderboardBots(now);
  assert.equal(bots.length, sameBots.length);
  assert.equal(bots[0].totalXp, sameBots[0].totalXp);
  assert.match(getIsoWeekKey(now), /^\d{4}-W\d{2}$/);
});
