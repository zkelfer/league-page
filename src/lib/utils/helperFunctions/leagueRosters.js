import { leagueID } from "$lib/utils/leagueInfo";
import { get } from "svelte/store";
import { rostersStore } from "$lib/stores";

// Dedupe concurrent roster fetches per league id (single-flight).
const inFlight = {};

export const getLeagueRosters = async (queryLeagueID = leagueID) => {
  const storedRoster = get(rostersStore)[queryLeagueID];
  if (
    storedRoster &&
    typeof storedRoster.rosters === "object" &&
    !Array.isArray(storedRoster.rosters) &&
    storedRoster.rosters !== null
  ) {
    return storedRoster;
  }
  if (inFlight[queryLeagueID]) {
    return inFlight[queryLeagueID];
  }
  inFlight[queryLeagueID] = (async () => {
    try {
      const res = await fetch(
        `https://api.sleeper.app/v1/league/${queryLeagueID}/rosters`,
        { compress: true },
      ).catch((err) => {
        console.error(err);
      });
      if (!res) {
        return { rosters: {}, startersAndReserve: [] };
      }
      const data = await res.json().catch((err) => {
        console.error(err);
      });

      if (res.ok) {
        const processedRosters = processRosters(data);
        rostersStore.update((r) => {
          r[queryLeagueID] = processedRosters;
          return r;
        });
        return processedRosters;
      } else {
        throw new Error(data);
      }
    } finally {
      delete inFlight[queryLeagueID];
    }
  })();
  return inFlight[queryLeagueID];
};

const processRosters = (rosters) => {
  const startersAndReserve = [];
  const rosterMap = {};
  for (const roster of rosters) {
    for (const starter of roster.starters) {
      startersAndReserve.push(starter);
    }
    if (roster.reserve) {
      for (const ir of roster.reserve) {
        startersAndReserve.push(ir);
      }
    }
    rosterMap[roster.roster_id] = roster;
  }
  return { rosters: rosterMap, startersAndReserve };
};
