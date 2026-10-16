import { get } from "svelte/store";
import { seasonWeeksStore } from "#lib/stores";
import { leagueID } from "#lib/utils/leagueInfo";
import { getLeagueData } from "./leagueData";
import { waitForAll } from "./multiPromise";
import { normalizeSeason, pairsForWeek } from "#lib/utils/stats/core.js";

export { pairsForWeek };

/**
 * Raw per-week regular-season matchups for ONE season, normalized (see
 * normalizeSeason in stats/core.js) and cached. Shared by the luck index, live
 * playoff odds and weekly recap so the whole site fetches each season's weeks
 * at most once.
 */
export const getSeasonWeeks = async (queryLeagueID = leagueID) => {
  const cached = get(seasonWeeksStore)[queryLeagueID];
  if (cached) return cached;

  const leagueData = await getLeagueData(queryLeagueID).catch((err) => {
    console.error(err);
  });
  if (!leagueData?.settings) return null;

  const regLen = (leagueData.settings.playoff_week_start || 15) - 1;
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

  const season = normalizeSeason({ ...leagueData, league_id: queryLeagueID }, weeksRaw);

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
