import { getLeagueData } from '#lib/utils/helper';

export async function load() {
    const leagueDataPromise = getLeagueData();

    return {
        leagueDataPromise
    };
}
