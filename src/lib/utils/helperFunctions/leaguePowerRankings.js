import { get } from "svelte/store";
import { dynastyRankingsStore } from "#lib/stores";
import { getLeagueRosters } from "./leagueRosters";
import { getLeagueTeamManagers } from "./leagueTeamManagers";
import { mapSleeperToFantasyCalc } from "./playerValues";
import { getTeamFromTeamManagers } from "./universalFunctions";
import { waitForAll } from "./multiPromise";

// Position groups we break dynasty value down by on the rankings page
const POSITION_GROUPS = ["QB", "RB", "WR", "TE"];

/**
 * Build dynasty power rankings: rank every roster by the total current
 * FantasyCalc dynasty value of the players it holds.
 *
 * @param {Object} playerValues - FantasyCalc value lookup from getPlayerValues()
 * @param {Object} playersInfo - Sleeper player dictionary from loadPlayers()
 * @returns {Promise<{rankings: Array, totalLeagueValue: number}>}
 */
export const getDynastyRankings = async (playerValues, playersInfo) => {
  const stored = get(dynastyRankingsStore);
  if (stored && Array.isArray(stored.rankings) && stored.rankings.length) {
    return stored;
  }

  // Without player values there's nothing to rank — fail soft.
  if (!playerValues || Object.keys(playerValues).length === 0 || !playersInfo) {
    return { rankings: [], totalLeagueValue: 0 };
  }

  const [rostersData, teamManagers] = await waitForAll(
    getLeagueRosters(),
    getLeagueTeamManagers(),
  ).catch((err) => {
    console.error(err);
  });

  if (!rostersData || !rostersData.rosters || !teamManagers) {
    return { rankings: [], totalLeagueValue: 0 };
  }

  const rosters = rostersData.rosters; // map of roster_id -> roster
  const rankings = [];

  for (const rosterID in rosters) {
    const roster = rosters[rosterID];
    const playerIDs = roster?.players || [];
    const starters = new Set(roster?.starters || []);

    let totalValue = 0;
    let starterValue = 0;
    let benchValue = 0;
    let trend = 0;
    const positionValue = { QB: 0, RB: 0, WR: 0, TE: 0 };
    const assets = [];

    for (const pid of playerIDs) {
      const val = mapSleeperToFantasyCalc(pid, playersInfo, playerValues);
      if (!val) continue;

      const v = val.value || 0;
      totalValue += v;
      trend += val.trend30Day || 0;
      if (starters.has(pid)) {
        starterValue += v;
      } else {
        benchValue += v;
      }

      const pos = val.position || playersInfo[pid]?.pos;
      if (positionValue[pos] !== undefined) {
        positionValue[pos] += v;
      }

      assets.push({
        id: pid,
        name:
          val.name ||
          (playersInfo[pid]
            ? `${playersInfo[pid].fn} ${playersInfo[pid].ln}`
            : "Unknown"),
        position: pos,
        value: v,
        trend: val.trend30Day || 0,
      });
    }

    assets.sort((a, b) => b.value - a.value);

    let team = { name: "Unknown Team", avatar: null };
    try {
      team = getTeamFromTeamManagers(teamManagers, rosterID) || team;
    } catch (err) {
      console.error(err);
    }

    rankings.push({
      rosterID: parseInt(rosterID),
      team,
      totalValue,
      starterValue,
      benchValue,
      trend,
      positionValue,
      topAssets: assets.slice(0, 3),
      playerCount: assets.length,
    });
  }

  rankings.sort((a, b) => b.totalValue - a.totalValue);
  rankings.forEach((r, i) => {
    r.rank = i + 1;
  });

  const totalLeagueValue = rankings.reduce((t, r) => t + r.totalValue, 0);

  const response = {
    rankings,
    totalLeagueValue,
    positionGroups: POSITION_GROUPS,
  };
  dynastyRankingsStore.set(response);
  return response;
};
