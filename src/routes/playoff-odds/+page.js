import { getLiveOdds, getLeagueTeamManagers } from '#lib/utils/helper';

export async function load() {
	return {
		oddsData: getLiveOdds(),
		leagueTeamManagersData: getLeagueTeamManagers(),
	};
}
