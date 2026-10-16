import { get } from "svelte/store";
import { seasonWeeksStore } from "#lib/stores";
import { leagueID } from "#lib/utils/leagueInfo";
import { getLeagueData } from "./leagueData";
import { waitForAll } from "./multiPromise";

/**
 * Raw per-week regular-season matchups for ONE season, normalized and cached.
 * Shared by the luck index, live playoff odds and weekly recap so the whole
 * site fetches each season's weeks at most once.
 *
 * A week is `completed` once Sleeper has scored it: every week of a finished
 * season, otherwise weeks <= settings.last_scored_leg (the in-progress week has
 * partial points and must not count).
 *
 * @returns {Promise<null | {
 *   leagueID, year, regLen, completedWeeks, playoffTeams, rosterPositions,
 *   rosterIDs: number[],
 *   weeks: Array<{ week, completed, teams: Array<{ rosterID, matchupID, points,
 *     starters, startersPoints, playersPoints, players }> }>
 * }>}
 */
export const getSeasonWeeks = async (queryLeagueID = leagueID) => {
  const cached = get(seasonWeeksStore)[queryLeagueID];
  if (cached) return cached;

  const leagueData = await getLeagueData(queryLeagueID).catch((err) => {
    console.error(err);
  });
  if (!leagueData?.settings) return null;

  const regLen = (leagueData.settings.playoff_week_start || 15) - 1;
  const finished = ["complete", "post_season"].includes(leagueData.status);
  const notStarted = leagueData.status === "pre_draft" || leagueData.status === "drafting";
  const completedWeeks = notStarted
    ? 0
    : finished
      ? regLen
      : Math.min(regLen, leagueData.settings.last_scored_leg || 0);

  const weekPromises = [];
  for (let w = 1; w <= regLen; w++) {
    weekPromises.push(
      fetch(`https://api.sleeper.app/v1/league/${queryLeagueID}/matchups/${w}`, {
        compress: true,
      })
        .then((res) => (res.ok ? res.json() : []))
        .catch((err) => {
          console.error(err);
          return [];
        }),
    );
  }
  const weeksRaw = await waitForAll(...weekPromises).catch((err) => {
    console.error(err);
  });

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

  const season = {
    leagueID: queryLeagueID,
    year: parseInt(leagueData.season),
    regLen,
    completedWeeks,
    playoffTeams: leagueData.settings.playoff_teams || 6,
    rosterPositions: leagueData.roster_positions || [],
    previousLeagueID: leagueData.previous_league_id,
    rosterIDs: [...rosterIDs].sort((a, b) => a - b),
    weeks,
  };

  seasonWeeksStore.update((s) => {
    s[queryLeagueID] = season;
    return s;
  });
  return season;
};

/**
 * Every season in the previous_league_id chain, newest first.
 * Seasons that fail to load are skipped rather than aborting the walk.
 */
export const getAllSeasonWeeks = async () => {
  const seasons = [];
  let cur = leagueID;
  while (cur && cur != 0) {
    const season = await getSeasonWeeks(cur);
    if (!season) break;
    seasons.push(season);
    cur = season.previousLeagueID;
  }
  return seasons;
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
