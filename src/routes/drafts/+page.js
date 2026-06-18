import {
  getUpcomingDraft,
  getPreviousDrafts,
  getLeagueTeamManagers,
  loadPlayers,
  getPlayerValues,
} from "$lib/utils/helper";

export async function load({ fetch }) {
  // Kick off players first so the upcoming-draft projection can reuse the same
  // promise instead of triggering a second /api/fetch_players_info request.
  const playersData = loadPlayers(fetch);
  const upcomingDraftData = getUpcomingDraft(fetch, playersData);
  const previousDraftsData = getPreviousDrafts();
  const leagueTeamManagersData = getLeagueTeamManagers();
  const playerValuesData = getPlayerValues(fetch);

  return {
    upcomingDraftData,
    previousDraftsData,
    leagueTeamManagersData,
    playersData,
    playerValuesData,
  };
}
