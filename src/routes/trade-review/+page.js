import { getLeagueTransactions, loadPlayers, getLeagueTeamManagers, getPreviousDrafts } from '$lib/utils/helper';
import { getPlayerValues } from '$lib/utils/helperFunctions/playerValues';

export async function load({ url, fetch }) {
    const manager = url?.searchParams?.get('manager');
    const season = url?.searchParams?.get('season');

    const transactionsData = getLeagueTransactions(false);
    const leagueTeamManagersData = getLeagueTeamManagers();
    const playersData = loadPlayers(fetch);
    const draftsData = getPreviousDrafts();
    const playerValuesData = getPlayerValues();

    return {
        transactionsData,
        leagueTeamManagersData,
        playersData,
        draftsData,
        playerValuesData,
        selectedManager: manager ? parseInt(manager) : null,
        selectedSeason: season ? parseInt(season) : null
    };
}
