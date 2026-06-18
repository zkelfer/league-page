import { leagueID } from "$lib/utils/leagueInfo";
import { waitForAll } from "./multiPromise";
import { predictScores } from "./predictOptimalScore";

// Logistic scale applied to the projected-score differential between two teams
// in a given week. A ~20-point projected edge => ~73% win probability.
const WIN_PROB_SCALE = 20;

/**
 * Project the upcoming season's standings from Sleeper weekly projections, then
 * derive the resulting (reverse-standings) draft order.
 *
 * For each roster we compute an optimal-lineup projected score per week
 * (reusing predictScores, which honors the league's real starter slots incl.
 * SUPER_FLEX), then walk the actual schedule: each scheduled matchup
 * contributes a win probability via a logistic on the score differential.
 * Expected wins -> projected standings -> reverse = draft order (worst first).
 *
 * @param {Object} rosters - processed rosters map (roster_id -> roster)
 * @param {Object} players - Sleeper player dict with weekly projections (.wi)
 * @param {Object} leagueData - league object (settings, roster_positions)
 * @param {Function} fetchFn - fetch (SSR-safe)
 * @returns {Promise<{draftOrder: (number[]|null), records: Object, hasSignal: boolean, regularSeasonLength: number}>}
 */
export const getProjectedStandings = async (
  rosters,
  players,
  leagueData,
  fetchFn = fetch,
) => {
  const regularSeasonLength =
    (leagueData?.settings?.playoff_week_start || 15) - 1;
  const rosterIds = Object.keys(rosters || {});

  if (!rosterIds.length || !players || !leagueData) {
    return {
      draftOrder: null,
      records: {},
      hasSignal: false,
      regularSeasonLength,
    };
  }

  // Projected optimal-lineup score per roster per week.
  const weeklyScores = {};
  let totalSignal = 0;
  for (const rid of rosterIds) {
    const rosterPlayers = [];
    for (const pid of rosters[rid]?.players || []) {
      if (!players[pid]) continue;
      rosterPlayers.push({ pos: players[pid].pos, wi: players[pid].wi });
    }
    weeklyScores[rid] = [];
    for (let w = 1; w <= regularSeasonLength; w++) {
      const s = predictScores(rosterPlayers, w, leagueData) || 0;
      weeklyScores[rid][w] = s;
      totalSignal += s;
    }
  }

  // No projection data yet (e.g. far preseason) — let the caller fall back.
  if (totalSignal <= 0) {
    return {
      draftOrder: null,
      records: {},
      hasSignal: false,
      regularSeasonLength,
    };
  }

  // Pull the (pre-set) schedule, one fetch per regular-season week.
  const weekPromises = [];
  for (let w = 1; w <= regularSeasonLength; w++) {
    weekPromises.push(
      fetchFn(`https://api.sleeper.app/v1/league/${leagueID}/matchups/${w}`, {
        compress: true,
      }),
    );
  }
  const weekResps = await waitForAll(...weekPromises).catch((err) => {
    console.error(err);
  });

  const expWins = {};
  const projPF = {};
  for (const rid of rosterIds) {
    expWins[rid] = 0;
    projPF[rid] = 0;
  }

  if (weekResps) {
    for (let i = 0; i < weekResps.length; i++) {
      const week = i + 1;
      const res = weekResps[i];
      if (!res || !res.ok) continue;
      const matchups = await res.json().catch((err) => {
        console.error(err);
      });
      if (!matchups) continue;

      const groups = {};
      for (const m of matchups) {
        if (m.matchup_id == null) continue;
        (groups[m.matchup_id] ??= []).push(String(m.roster_id));
      }
      for (const mid in groups) {
        const pair = groups[mid];
        if (pair.length !== 2) continue;
        const [a, b] = pair;
        const pa = weeklyScores[a]?.[week] || 0;
        const pb = weeklyScores[b]?.[week] || 0;
        const pAwin = 1 / (1 + Math.exp(-(pa - pb) / WIN_PROB_SCALE));
        expWins[a] += pAwin;
        expWins[b] += 1 - pAwin;
        projPF[a] += pa;
        projPF[b] += pb;
      }
    }
  }

  // Best projected record first…
  const standings = rosterIds
    .slice()
    .sort((x, y) => expWins[y] - expWins[x] || projPF[y] - projPF[x]);
  // …draft order is the reverse (worst projected record picks first).
  const draftOrder = standings
    .slice()
    .reverse()
    .map((rid) => rosters[rid].roster_id);

  const records = {};
  for (const rid of rosterIds) {
    const wins = Math.round(expWins[rid]);
    records[rosters[rid].roster_id] = {
      wins,
      losses: regularSeasonLength - wins,
      expWins: Math.round(expWins[rid] * 10) / 10,
      projPF: Math.round(projPF[rid]),
    };
  }

  return { draftOrder, records, hasSignal: true, regularSeasonLength };
};
