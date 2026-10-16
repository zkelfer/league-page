import { getLeagueStandings, getLeagueTeamManagers, getLiveOdds } from '#lib/utils/helper';

export async function load() {

    const standingsData = getLeagueStandings();
    const leagueTeamManagersData = getLeagueTeamManagers();
    const oddsData = getLiveOdds();

    return {
        standingsData,
        leagueTeamManagersData,
        oddsData,
    };
}
