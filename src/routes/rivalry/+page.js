import { getLeagueTeamManagers, loadPlayers, getLeagueTransactions, getLeagueRecords, getHeadToHead } from '#lib/utils/helper';

export async function load({url, fetch}) {

    const playerOne = url?.searchParams?.get('player_one');
    const playerTwo = url?.searchParams?.get('player_two');
    const view = url?.searchParams?.get('view'); // 'h2h' lands on the Head-to-Head tab

    return {
        leagueTeamManagerData: getLeagueTeamManagers(),
        playersData: loadPlayers(fetch),
        transactionsData: getLeagueTransactions(),
        recordsData: getLeagueRecords(),
        headToHeadData: getHeadToHead(),
        playerOne,
        playerTwo,
        view,
    };
}
