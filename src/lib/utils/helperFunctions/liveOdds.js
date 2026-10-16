import { getSeasonWeeks } from "./seasonWeeks";
import { pairsForWeek } from "#lib/utils/stats/core.js";
import { seededBracket } from "#lib/utils/projection/engine.js";

// mulberry32 — same seeded PRNG the preseason simulator uses, so a given set of
// results always produces the same odds (no flicker between page loads).
const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const randNormal = (rng) => {
  let u = 0,
    v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// How many "phantom" league-average weeks each team's mean is shrunk toward.
// Early in the season a hot 2-week start shouldn't read as a juggernaut.
const SHRINK_WEEKS = 3;
const MIN_SD = 12;

/**
 * Live playoff odds (pure). Locks in every completed game, then simulates the
 * remaining real regular-season schedule and the playoffs `sims` times.
 *
 * Team model: weekly score ~ Normal(mean, sd), where mean is the team's
 * points-per-game shrunk toward the league average and sd is the league-wide
 * spread of weekly scores around each team's own average.
 *
 * Seeding and toilet bowl follow the preseason simulator's conventions:
 * seed by wins then points-for; the bottom 4 play a toilet bracket where the
 * lower score advances.
 */
export const simulateLiveOdds = (season, { sims = 10000, seed = 2026 } = {}) => {
  const ids = season.rosterIDs;
  const n = ids.length;
  if (n < 2) return null;

  // ---- lock in completed results ----
  const baseWins = {},
    basePF = {},
    scores = {};
  for (const rid of ids) {
    baseWins[rid] = 0;
    basePF[rid] = 0;
    scores[rid] = [];
  }
  for (const wk of season.weeks) {
    if (!wk.completed) continue;
    for (const t of wk.teams) {
      if (t.matchupID == null) continue;
      basePF[t.rosterID] += t.points;
      scores[t.rosterID].push(t.points);
    }
    for (const [a, b] of pairsForWeek(wk)) {
      if (a.points > b.points) baseWins[a.rosterID] += 1;
      else if (b.points > a.points) baseWins[b.rosterID] += 1;
      else {
        baseWins[a.rosterID] += 0.5;
        baseWins[b.rosterID] += 0.5;
      }
    }
  }

  // ---- team model ----
  const all = ids.flatMap((rid) => scores[rid]);
  const leagueMean = all.length ? all.reduce((s, x) => s + x, 0) / all.length : 100;
  const model = {};
  let sqResid = 0,
    residN = 0;
  for (const rid of ids) {
    const s = scores[rid];
    const avg = s.length ? s.reduce((a, b) => a + b, 0) / s.length : leagueMean;
    for (const x of s) {
      sqResid += (x - avg) ** 2;
      residN++;
    }
    model[rid] = {
      mean: (avg * s.length + leagueMean * SHRINK_WEEKS) / (s.length + SHRINK_WEEKS),
      ppg: avg,
    };
  }
  const sd = Math.max(MIN_SD, residN > n ? Math.sqrt(sqResid / (residN - n)) : 25);

  const remaining = season.weeks
    .filter((wk) => !wk.completed)
    .map((wk) => pairsForWeek(wk).map(([a, b]) => [a.rosterID, b.rosterID]));

  // ---- simulate ----
  const rng = mulberry32(seed + season.completedWeeks * 7919);
  const roll = (rid) => Math.max(0, model[rid].mean + randNormal(rng) * sd);
  const playoffTeams = Math.min(season.playoffTeams, n);
  const byes = playoffTeams <= 1 ? 0 : 2 ** Math.ceil(Math.log2(playoffTeams)) - playoffTeams;
  const toiletCount = Math.min(4, Math.max(0, n - playoffTeams));

  const tally = {};
  for (const rid of ids) {
    tally[rid] = { playoffs: 0, bye: 0, title: 0, toilet: 0, wins: 0, seedCounts: new Array(n).fill(0) };
  }

  for (let s = 0; s < sims; s++) {
    const wins = { ...baseWins };
    const pf = { ...basePF };
    for (const games of remaining) {
      for (const [a, b] of games) {
        const sa = roll(a),
          sb = roll(b);
        pf[a] += sa;
        pf[b] += sb;
        if (sa >= sb) wins[a]++;
        else wins[b]++;
      }
    }
    const order = [...ids].sort((x, y) => wins[y] - wins[x] || pf[y] - pf[x]);
    order.forEach((rid, i) => {
      tally[rid].seedCounts[i]++;
      tally[rid].wins += wins[rid];
    });

    const seeds = order.slice(0, playoffTeams);
    seeds.forEach((rid, i) => {
      tally[rid].playoffs++;
      if (i < byes) tally[rid].bye++;
    });
    const playoff = seededBracket(seeds, (h, a) => (roll(h) >= roll(a) ? h : a));
    tally[playoff.champion].title++;

    if (toiletCount >= 2) {
      const tseeds = order.slice(-toiletCount).reverse();
      const toilet = seededBracket(tseeds, (h, a) => (roll(h) <= roll(a) ? h : a));
      tally[toilet.champion].toilet++;
    }
  }

  const pct = (x) => (100 * x) / sims;
  const teams = ids
    .map((rid) => ({
      rosterID: rid,
      wins: baseWins[rid],
      losses: season.completedWeeks - baseWins[rid],
      pf: basePF[rid],
      ppg: model[rid].ppg,
      projWins: tally[rid].wins / sims,
      playoffs: pct(tally[rid].playoffs),
      bye: pct(tally[rid].bye),
      title: pct(tally[rid].title),
      toilet: pct(tally[rid].toilet),
      // in every sim / in no sim — "clinched"/"eliminated" in simulation terms
      lockedIn: tally[rid].playoffs === sims,
      lockedOut: tally[rid].playoffs === 0,
      seedOdds: tally[rid].seedCounts.map(pct),
      remainingSOS: (() => {
        const opps = remaining.flatMap((g) =>
          g.filter(([a, b]) => a === rid || b === rid).map(([a, b]) => (a === rid ? b : a)),
        );
        return opps.length ? opps.reduce((s, o) => s + model[o].ppg, 0) / opps.length : null;
      })(),
    }))
    .sort((x, y) => y.playoffs - x.playoffs || y.title - x.title || y.projWins - x.projWins);

  return {
    year: season.year,
    completedWeeks: season.completedWeeks,
    regLen: season.regLen,
    remainingWeeks: remaining.length,
    playoffTeams,
    byes,
    sims,
    leagueMean,
    sd,
    teams,
  };
};

export const getLiveOdds = async (opts) => {
  const season = await getSeasonWeeks().catch((err) => {
    console.error(err);
  });
  if (!season || season.completedWeeks < 1) return null;
  return simulateLiveOdds(season, opts);
};
