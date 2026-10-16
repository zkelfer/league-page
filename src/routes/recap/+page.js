import { getWeeklyRecap, getLeagueTeamManagers, loadPlayers } from '#lib/utils/helper';

export async function load({ url, fetch }) {
	const week = parseInt(url.searchParams.get('week')) || undefined;
	const recapData = loadPlayers(fetch).then((p) => getWeeklyRecap(week, p?.players));
	return {
		recapData,
		leagueTeamManagersData: getLeagueTeamManagers(),
	};
}
