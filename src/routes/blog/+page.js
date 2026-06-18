import { redirect } from '@sveltejs/kit';
import { enableBlog, getBlogPosts, getLeagueTeamManagers } from '$lib/utils/helper';

export function load({ url, fetch }) {
    // Blog is disabled — the nav hides the tab, but guard direct visits too
    // (a load function must return an object, never a boolean).
    if(!enableBlog) throw redirect(307, '/');

    const queryPage = url?.searchParams?.get('page') || 1;
    const filterKey = url?.searchParams?.get('filter') || '';
    const postsData = getBlogPosts(fetch);
    const leagueTeamManagersData = getLeagueTeamManagers();

    return {
        queryPage,
        postsData,
        filterKey,
        leagueTeamManagersData,
    };
}