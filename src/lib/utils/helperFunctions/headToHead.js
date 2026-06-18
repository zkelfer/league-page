import { leagueID } from "$lib/utils/leagueInfo";
import { get } from "svelte/store";
import { headToHeadStore } from "$lib/stores";
import { getLeagueData } from "./leagueData";
import { getLeagueTeamManagers } from "./leagueTeamManagers";
import { waitForAll } from "./multiPromise";
import { round } from "./universalFunctions";

/**
 * Build an all-time head-to-head matrix between every manager.
 *
 * Walks the previous_league_id chain, fetching each season's regular-season
 * matchups ONCE, grouping by matchup_id, and tallying results per manager
 * pair (keyed by primary owner/manager ID so it follows managers across
 * roster changes). Far cheaper than calling the single-pair rivalry fetcher
 * once per pair.
 *
 * @returns {Promise<{managers: Array, matrix: Object}>}
 *   matrix[a][b] = { wins, losses, ties, games, pf, pa, biggest } for manager a vs b
 */
export const getHeadToHead = async () => {
  const stored = get(headToHeadStore);
  if (stored && stored.matrix && stored.managers?.length) {
    return stored;
  }

  const teamManagers = await getLeagueTeamManagers().catch((err) => {
    console.error(err);
  });
  if (!teamManagers || !teamManagers.teamManagersMap) {
    return { managers: [], matrix: {} };
  }

  const records = {};
  const ensure = (a, b) => {
    if (!records[a]) records[a] = {};
    if (!records[a][b]) {
      records[a][b] = {
        wins: 0,
        losses: 0,
        ties: 0,
        games: 0,
        pf: 0,
        pa: 0,
        biggest: null,
      };
    }
    return records[a][b];
  };

  let curLeagueID = leagueID;
  while (curLeagueID && curLeagueID != 0) {
    const leagueData = await getLeagueData(curLeagueID).catch((err) => {
      console.error(err);
    });
    if (!leagueData) break;

    const year = parseInt(leagueData.season);
    const playoffStart = leagueData.settings?.playoff_week_start || 15;

    // roster_id -> primary manager ID for this season
    const yearManagers = teamManagers.teamManagersMap[year] || {};
    const rosterToManager = {};
    for (const rid in yearManagers) {
      const mgrs = yearManagers[rid].managers;
      if (mgrs && mgrs.length) rosterToManager[rid] = mgrs[0];
    }

    // fetch each regular-season week once
    const weekPromises = [];
    for (let w = 1; w < playoffStart; w++) {
      weekPromises.push(
        fetch(
          `https://api.sleeper.app/v1/league/${curLeagueID}/matchups/${w}`,
          { compress: true },
        ),
      );
    }
    const weekResps = await waitForAll(...weekPromises).catch((err) => {
      console.error(err);
    });

    if (weekResps) {
      for (let i = 0; i < weekResps.length; i++) {
        const week = i + 1;
        const res = weekResps[i];
        if (!res || !res.ok) continue;
        const matchups = await res.json().catch((err) => {
          console.error(err);
        });
        if (!matchups || !matchups.length) continue;

        // group both sides of each game by matchup_id
        const groups = {};
        for (const m of matchups) {
          if (m.matchup_id == null) continue;
          if (!groups[m.matchup_id]) groups[m.matchup_id] = [];
          groups[m.matchup_id].push(m);
        }

        for (const mid in groups) {
          const pair = groups[mid];
          if (pair.length !== 2) continue;
          const [x, y] = pair;
          const mgrX = rosterToManager[x.roster_id];
          const mgrY = rosterToManager[y.roster_id];
          if (!mgrX || !mgrY || mgrX === mgrY) continue;

          const px = x.points || 0;
          const py = y.points || 0;
          // skip unplayed games (future weeks of an in-season league)
          if (px === 0 && py === 0) continue;

          const recX = ensure(mgrX, mgrY);
          const recY = ensure(mgrY, mgrX);
          recX.pf += px;
          recX.pa += py;
          recX.games++;
          recY.pf += py;
          recY.pa += px;
          recY.games++;

          if (px > py) {
            recX.wins++;
            recY.losses++;
          } else if (px < py) {
            recX.losses++;
            recY.wins++;
          } else {
            recX.ties++;
            recY.ties++;
          }

          const margin = Math.abs(px - py);
          const winnerRec = px >= py ? recX : recY;
          if (!winnerRec.biggest || margin > winnerRec.biggest.margin) {
            winnerRec.biggest = { margin: round(margin), year, week };
          }
        }
      }
    }

    curLeagueID = leagueData.previous_league_id;
  }

  // Display managers = current-season primary owners (one row/col each)
  const currentYear = teamManagers.currentSeason;
  const curMap = teamManagers.teamManagersMap[currentYear] || {};
  const managersList = [];
  const seen = new Set();
  for (const rid in curMap) {
    const mgrs = curMap[rid].managers;
    if (!mgrs || !mgrs.length || seen.has(mgrs[0])) continue;
    seen.add(mgrs[0]);
    const user = teamManagers.users[mgrs[0]];
    managersList.push({
      managerID: mgrs[0],
      name: user?.display_name || curMap[rid].team?.name || "Unknown",
      avatar: curMap[rid].team?.avatar || null,
      rosterID: parseInt(rid),
    });
  }

  const response = { managers: managersList, matrix: records };
  headToHeadStore.set(response);
  return response;
};
