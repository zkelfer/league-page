import { getSeasonWeeks, pairsForWeek } from "./seasonWeeks";
import { computeAllPlay } from "./allPlay";
import { leagueID } from "#lib/utils/leagueInfo";
import { waitForAll } from "./multiPromise";

// Which player positions may fill each Sleeper lineup slot.
const SLOT_ELIGIBLE = {
  QB: ["QB"],
  RB: ["RB"],
  WR: ["WR"],
  TE: ["TE"],
  K: ["K"],
  DEF: ["DEF"],
  DL: ["DL"],
  LB: ["LB"],
  DB: ["DB"],
  FLEX: ["RB", "WR", "TE"],
  WRRB_FLEX: ["RB", "WR"],
  REC_FLEX: ["WR", "TE"],
  SUPER_FLEX: ["QB", "RB", "WR", "TE"],
  IDP_FLEX: ["DL", "LB", "DB"],
};

/**
 * Best possible starting lineup score from a roster's actual weekly points.
 * Filling the most restrictive slots first is optimal because the flex slots'
 * eligible sets are supersets of the fixed slots'.
 */
export const optimalPoints = (team, rosterPositions, players) => {
  const slots = rosterPositions
    .filter((s) => SLOT_ELIGIBLE[s])
    .sort((a, b) => SLOT_ELIGIBLE[a].length - SLOT_ELIGIBLE[b].length);
  const pool = (team.players || [])
    .map((pid) => ({ pid, pos: players?.[pid]?.pos, pts: team.playersPoints?.[pid] || 0 }))
    .sort((a, b) => b.pts - a.pts);
  const used = new Set();
  let total = 0;
  for (const slot of slots) {
    const pick = pool.find((p) => !used.has(p.pid) && SLOT_ELIGIBLE[slot].includes(p.pos));
    if (pick) {
      used.add(pick.pid);
      total += pick.pts;
    }
  }
  return total;
};

const fetchTransactions = async (week) => {
  const res = await fetch(`https://api.sleeper.app/v1/league/${leagueID}/transactions/${week}`, {
    compress: true,
  }).catch((err) => {
    console.error(err);
  });
  if (!res?.ok) return [];
  return (await res.json().catch(() => [])) || [];
};

/**
 * Everything the weekly recap page needs for one completed week.
 * @param {number} [requestedWeek] defaults to the latest completed week
 * @param {object} playersInfo player dictionary from loadPlayers (fn, ln, pos, t)
 */
export const getWeeklyRecap = async (requestedWeek, playersInfo) => {
  const season = await getSeasonWeeks().catch((err) => {
    console.error(err);
  });
  if (!season || season.completedWeeks < 1) return null;

  const week = Math.min(Math.max(1, requestedWeek || season.completedWeeks), season.completedWeeks);
  const wk = season.weeks[week - 1];
  const players = playersInfo || {};
  const name = (pid) =>
    players[pid] ? `${players[pid].fn} ${players[pid].ln}` : `Player ${pid}`;

  // ---- this week's games ----
  const teams = wk.teams
    .filter((t) => t.matchupID != null)
    .map((t) => {
      const optimal = optimalPoints(t, season.rosterPositions, players);
      return { ...t, optimal, benchLeft: Math.max(0, optimal - t.points) };
    });
  const games = pairsForWeek({ teams }).map(([a, b]) => {
    const [winner, loser] = a.points >= b.points ? [a, b] : [b, a];
    return { winner, loser, margin: winner.points - loser.points };
  });

  const byPoints = [...teams].sort((x, y) => y.points - x.points);
  const winners = games.map((g) => g.winner).sort((x, y) => x.points - y.points);
  const losers = games.map((g) => g.loser).sort((x, y) => y.points - x.points);

  // top individual starter performance
  let mvp = null;
  for (const t of teams) {
    t.starters.forEach((pid, i) => {
      const pts = t.startersPoints[i] || 0;
      if (pid && pid !== "0" && (!mvp || pts > mvp.points)) {
        mvp = { pid, name: name(pid), pos: players[pid]?.pos, team: players[pid]?.t, points: pts, rosterID: t.rosterID };
      }
    });
  }

  // ---- transactions: best pickup this week + season tendencies ----
  const txWeeks = [];
  for (let w = 1; w <= Math.min(season.regLen, season.completedWeeks + 1); w++) txWeeks.push(w);
  const txByWeek = await waitForAll(...txWeeks.map(fetchTransactions)).catch((err) => {
    console.error(err);
    return [];
  });

  let bestPickup = null;
  for (const tx of txByWeek[week - 1] || []) {
    if (tx.status !== "complete" || !["waiver", "free_agent"].includes(tx.type)) continue;
    for (const [pid, rid] of Object.entries(tx.adds || {})) {
      const team = teams.find((t) => t.rosterID === rid);
      const pts = team?.playersPoints?.[pid] || 0;
      const started = team?.starters?.includes(pid);
      if (!bestPickup || pts > bestPickup.points) {
        bestPickup = { pid, name: name(pid), pos: players[pid]?.pos, rosterID: rid, points: pts, started, faab: tx.settings?.waiver_bid || 0 };
      }
    }
  }

  const tendencies = {};
  const ensure = (rid) =>
    (tendencies[rid] ||= { rosterID: rid, trades: 0, adds: 0, faab: 0, positions: {} });
  for (const rid of season.rosterIDs) ensure(rid);
  for (const list of txByWeek) {
    for (const tx of list || []) {
      if (tx.status !== "complete") continue;
      if (tx.type === "trade") {
        for (const rid of tx.roster_ids || []) ensure(rid).trades++;
        continue;
      }
      if (!["waiver", "free_agent"].includes(tx.type)) continue;
      for (const [pid, rid] of Object.entries(tx.adds || {})) {
        const rec = ensure(rid);
        rec.adds++;
        const pos = players[pid]?.pos || "?";
        rec.positions[pos] = (rec.positions[pos] || 0) + 1;
      }
      if (tx.type === "waiver" && tx.settings?.waiver_bid) {
        for (const rid of tx.consenter_ids || tx.roster_ids || []) ensure(rid).faab += tx.settings.waiver_bid;
      }
    }
  }
  for (const t of Object.values(tendencies)) {
    const top = Object.entries(t.positions).sort((a, b) => b[1] - a[1])[0];
    t.topPosition = top ? top[0] : null;
  }

  // ---- luck this week + season-to-date strength of schedule ----
  const weekOnly = { ...season, weeks: season.weeks.map((w) => ({ ...w, completed: w.week === week })) };
  const weekLuck = computeAllPlay(weekOnly).sort((x, y) => y.luck - x.luck);
  const seasonToDate = computeAllPlay({
    ...season,
    weeks: season.weeks.map((w) => ({ ...w, completed: w.week <= week })),
  }).sort((x, y) => y.sos - x.sos);

  return {
    year: season.year,
    week,
    completedWeeks: season.completedWeeks,
    games: games.sort((x, y) => y.winner.points - x.winner.points),
    awards: {
      high: byPoints[0],
      low: byPoints[byPoints.length - 1],
      blowout: [...games].sort((x, y) => y.margin - x.margin)[0],
      nailBiter: [...games].sort((x, y) => x.margin - y.margin)[0],
      benchBoss: [...teams].sort((x, y) => y.benchLeft - x.benchLeft)[0],
      perfect: teams.filter((t) => t.optimal > 0 && t.benchLeft < 0.01),
      luckiestWin: winners[0],
      unluckiestLoss: losers[0],
      mvp,
      bestPickup,
      luckiest: weekLuck[0],
      unluckiest: weekLuck[weekLuck.length - 1],
    },
    sos: seasonToDate,
    tendencies: Object.values(tendencies).sort((x, y) => y.adds + y.trades - (x.adds + x.trades)),
  };
};
