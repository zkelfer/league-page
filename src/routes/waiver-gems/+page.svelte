<script>
	import BlitzLoading from '$lib/Blitz/BlitzLoading.svelte';
	import WaiverGems from '$lib/WaiverGems/index.svelte';
	import { waitForAll, getWaiverGems } from '$lib/utils/helper';

	export let data;
	const { transactionsData, playersData, leagueTeamManagersData, playerValuesData, rostersData } = data;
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

	.center {
		text-align: center;
	}
</style>

<div id="main">
	{#await waitForAll(transactionsData, playersData, leagueTeamManagersData, playerValuesData, rostersData)}
		<BlitzLoading label="Digging up the all-time waiver gems..." />
	{:then [{transactions}, playersInfo, leagueTeamManagers, playerValuesResult, rosters]}
		{@const { gems, gotAway } = getWaiverGems({
			transactionsData: transactions,
			playerValues: playerValuesResult?.values,
			playersInfo: playersInfo?.players,
			rosters,
			leagueTeamManagers,
		})}
		<WaiverGems {gems} {gotAway} {leagueTeamManagers} />
	{:catch error}
		<p class="center">Something went wrong: {error.message}</p>
	{/await}
</div>
