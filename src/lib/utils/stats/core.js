// ============================================================================
// Pure stat math behind the luck index, playoff odds and weekly recap (wrapped
// by helperFunctions/*). No imports, no stores, no fetch — keep it that way so
// it stays easy to test and can run in plain Node without a bundler.
// ============================================================================

/**
 * Normalize a Sleeper league + its raw weekly matchups into one season object.
 * A week is `completed` once Sleeper has scored it: every week of a finished
 * season, otherwise weeks <= settings.last_scored_leg (the in-progress week has
 * partial points and must not count).
 */
export const normalizeSeason = (leagueData, weeksRaw) => {
  const regLen = (leagueData.settings.playoff_week_start || 15) - 1;
  const finished = ["complete", "post_season"].includes(leagueData.status);
  const notStarted = leagueData.status === "pre_draft" || leagueData.status === "drafting";
  const completedWeeks = notStarted
    ? 0
    : finished
      ? regLen
      : Math.min(regLen, leagueData.settings.last_scored_leg || 0);

  const rosterIDs = new Set();
  const weeks = (weeksRaw || []).map((raw, i) => {
    const week = i + 1;
    const teams = (raw || []).map((m) => {
      rosterIDs.add(m.roster_id);
      return {
        rosterID: m.roster_id,
        matchupID: m.matchup_id,
        points: m.points || 0,
        starters: m.starters || [],
        startersPoints: m.starters_points || [],
        playersPoints: m.players_points || {},
        players: m.players || [],
      };
    });
    return { week, completed: week <= completedWeeks, teams };
  });

  return {
    leagueID: leagueData.league_id,
    year: parseInt(leagueData.season),
    regLen,
    completedWeeks,
    playoffTeams: leagueData.settings.playoff_teams || 6,
    rosterPositions: leagueData.roster_positions || [],
    previousLeagueID: leagueData.previous_league_id,
    rosterIDs: [...rosterIDs].sort((a, b) => a - b),
    weeks,
  };
};

/**
 * Group a week's teams into head-to-head pairs by matchup_id.
 * @returns {Array<[team, team]>}
 */
export const pairsForWeek = (weekObj) => {
  const groups = {};
  for (const t of weekObj?.teams || []) {
    if (t.matchupID == null) continue;
    (groups[t.matchupID] ||= []).push(t);
  }
  return Object.values(groups).filter((g) => g.length === 2);
};

/**
 * All-play + luck for one season.
 *
 * All-play: each week, a team is credited with a win against every team it
 * outscored, as if it played the whole league. Expected wins = sum over weeks
 * of (teams beaten + half of ties) / (teams - 1). Luck = actual wins - expected
 * wins: +2.0 means two more wins than the scores deserved.
 *
 * Strength of schedule = average points scored by the opponents you actually
 * faced, in the weeks you faced them.
 */
export const computeAllPlay = (season) => {
  const byRoster = {};
  const ensure = (rid) =>
    (byRoster[rid] ||= {
      rosterID: rid,
      games: 0,
      wins: 0,
      losses: 0,
      ties: 0,
      apWins: 0,
      apLosses: 0,
      apTies: 0,
      expectedWins: 0,
      pf: 0,
      pa: 0,
      oppPoints: 0,
    });

  for (const wk of season.weeks) {
    if (!wk.completed) continue;
    const scored = wk.teams.filter((t) => t.matchupID != null);
    const n = scored.length;
    if (n < 2) continue;

    for (const t of scored) {
      const rec = ensure(t.rosterID);
      let beat = 0,
        tied = 0;
      for (const o of scored) {
        if (o.rosterID === t.rosterID) continue;
        if (t.points > o.points) beat++;
        else if (t.points === o.points) tied++;
      }
      rec.apWins += beat;
      rec.apTies += tied;
      rec.apLosses += n - 1 - beat - tied;
      rec.expectedWins += (beat + tied / 2) / (n - 1);
    }

    for (const [a, b] of pairsForWeek(wk)) {
      for (const [me, opp] of [
        [a, b],
        [b, a],
      ]) {
        const rec = ensure(me.rosterID);
        rec.games++;
        rec.pf += me.points;
        rec.pa += opp.points;
        rec.oppPoints += opp.points;
        if (me.points > opp.points) rec.wins++;
        else if (me.points < opp.points) rec.losses++;
        else rec.ties++;
      }
    }
  }

  return Object.values(byRoster)
    .map((r) => {
      const apGames = r.apWins + r.apLosses + r.apTies;
      const actualWins = r.wins + r.ties / 2;
      return {
        ...r,
        apPct: apGames ? (r.apWins + r.apTies / 2) / apGames : 0,
        winPct: r.games ? actualWins / r.games : 0,
        luck: actualWins - r.expectedWins,
        sos: r.games ? r.oppPoints / r.games : 0,
      };
    })
    .sort((x, y) => y.apPct - x.apPct);
};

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

/**
 * Everything the weekly recap needs for one completed week.
 * @param {object} season     from normalizeSeason
 * @param {object} players    player dictionary keyed by id: { fn, ln, pos, t }
 * @param {Array}  txByWeek   Sleeper transactions per week (index 0 = week 1)
 * @param {number} [requestedWeek] defaults to the latest completed week
 */
export const buildWeeklyRecap = (season, players = {}, txByWeek = [], requestedWeek) => {
  if (!season || season.completedWeeks < 1) return null;

  const week = Math.min(Math.max(1, requestedWeek || season.completedWeeks), season.completedWeeks);
  const wk = season.weeks[week - 1];
  const name = (pid) => (players[pid] ? `${players[pid].fn} ${players[pid].ln}` : `Player ${pid}`);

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
  let bestPickup = null;
  for (const tx of txByWeek[week - 1] || []) {
    if (tx.status !== "complete" || !["waiver", "free_agent"].includes(tx.type)) continue;
    for (const [pid, rid] of Object.entries(tx.adds || {})) {
      const team = teams.find((t) => t.rosterID === rid);
      const pts = team?.playersPoints?.[pid] || 0;
      const started = !!team?.starters?.includes(pid);
      if (!bestPickup || pts > bestPickup.points) {
        bestPickup = { pid, name: name(pid), pos: players[pid]?.pos, rosterID: rid, points: pts, started, faab: tx.settings?.waiver_bid || 0 };
      }
    }
  }

  const tendencies = {};
  const ensure = (rid) => (tendencies[rid] ||= { rosterID: rid, trades: 0, adds: 0, faab: 0, positions: {} });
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
  const weekLuck = computeAllPlay({ ...season, weeks: season.weeks.map((w) => ({ ...w, completed: w.week === week })) })
    .sort((x, y) => y.luck - x.luck);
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
