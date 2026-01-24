import { getPreviousDrafts, getLeagueTeamManagers, loadPlayers, getPlayerValues } from '$lib/utils/helper';

export async function load({ fetch }) {
    const previousDraftsData = getPreviousDrafts();
    const leagueTeamManagersData = getLeagueTeamManagers();
    const playersData = loadPlayers(fetch);
    const playerValuesData = getPlayerValues(fetch);

    return {
        previousDraftsData,
        leagueTeamManagersData,
        playersData,
        playerValuesData,
    };
}
