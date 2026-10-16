import {
  getLeagueTransactions,
  loadPlayers,
  getLeagueTeamManagers,
  getPlayerValues,
  getLeagueRosters,
} from "#lib/utils/helper";

// "Best Waiver Pickups of All Time" — its own dedicated page. Loads the same
// real data the gems computation needs: all-time digested transactions, the
// player dictionary, current FantasyCalc values, current rosters (for ownership)
// and the roster→manager mapping.
export async function load({ fetch }) {
  const transactionsData = getLeagueTransactions(false);
  const leagueTeamManagersData = getLeagueTeamManagers();
  const playersData = loadPlayers(fetch);
  const playerValuesData = getPlayerValues(fetch);
  const rostersData = getLeagueRosters();

  return {
    transactionsData,
    leagueTeamManagersData,
    playersData,
    playerValuesData,
    rostersData,
  };
}
