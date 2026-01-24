import { getUpcomingDraft, getPreviousDrafts, getLeagueTeamManagers, loadPlayers, getPlayerValues } from '$lib/utils/helper';

export async function load({ fetch }) {
    const upcomingDraftData = getUpcomingDraft();
    const previousDraftsData = getPreviousDrafts();
    const leagueTeamManagersData = getLeagueTeamManagers();
    const playersData = loadPlayers(fetch);
    const playerValuesData = getPlayerValues(fetch);

    return {
        upcomingDraftData,
        previousDraftsData,
        leagueTeamManagersData,
        playersData,
        playerValuesData,
    };
}