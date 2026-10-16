import { getAllSeasonWeeks, pairsForWeek } from "./seasonWeeks";
import { getLeagueTeamManagers } from "./leagueTeamManagers";
import { waitForAll } from "./multiPromise";

/**
 * All-play + luck for one season (pure).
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

/**
 * Luck index for the current season plus every manager-season in league
 * history (for the luckiest / unluckiest ever lists).
 */
export const getLuckIndex = async () => {
  const [seasons, teamManagers] = await waitForAll(
    getAllSeasonWeeks(),
    getLeagueTeamManagers(),
  ).catch((err) => {
    console.error(err);
    return [];
  });
  if (!seasons?.length || !teamManagers) {
    return { current: null, history: [], teamManagers };
  }

  const perSeason = seasons
    .filter((s) => s.completedWeeks > 0)
    .map((s) => ({ year: s.year, completedWeeks: s.completedWeeks, rows: computeAllPlay(s) }));

  const current = perSeason.find((s) => s.year === seasons[0].year) || null;

  const history = perSeason.flatMap((s) =>
    s.rows.map((r) => ({ ...r, year: s.year, completedWeeks: s.completedWeeks })),
  );

  return { current, history, teamManagers };
};
