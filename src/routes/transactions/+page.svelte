<script>
	import LinearProgress from '@smui/linear-progress';
	import BlitzLoading from '$lib/Blitz/BlitzLoading.svelte';
	import { TransactionsPage } from '$lib/components'
    import { waitForAll } from '$lib/utils/helper';

    export let data;
    const {show, query, page, playersData, transactionsData, leagueTeamManagersData, playerValuesData, rostersData} = data;

	const perPage = 10;
</script>

<style>
    #main {
        position: relative;
        z-index: 1;
        display: block;
        margin: 30px auto;
		width: 95%;
		max-width: 1000px;
        overflow-y: hidden;
    }

	.loading {
		display: block;
		position: relative;
		z-index: 1;
		width: 85%;
		max-width: 500px;
		margin: 80px auto;
	}
</style>

<div id="main">
    {#await waitForAll(transactionsData, playersData, leagueTeamManagersData, playerValuesData, rostersData)}
        <BlitzLoading label="Loading league transactions..." />
    {:then [{transactions, currentTeams, stale}, playersInfo, leagueTeamManagers, playerValuesResult, rosters]}
        <TransactionsPage {playersInfo} {stale} {transactions} {currentTeams} {show} {query} queryPage={page} {perPage} postUpdate={true} {leagueTeamManagers} playerValues={playerValuesResult?.values} {rosters} />
    {:catch error}
        <p class="center">Something went wrong: {error.message}</p>
    {/await}
</div>