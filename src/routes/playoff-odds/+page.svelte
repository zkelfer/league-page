<script>
	import BlitzLoading from '#lib/Blitz/BlitzLoading.svelte';
	import PlayoffOdds from '#lib/PlayoffOdds/index.svelte';
	import { waitForAll } from '#lib/utils/helper';

	let { data } = $props();
</script>

<style>
	#main {
		position: relative;
		z-index: 1;
		margin: 30px auto;
		width: 95%;
		max-width: 1000px;
	}
	.center {
		text-align: center;
	}
</style>

<div id="main">
	{#await waitForAll(data.oddsData, data.leagueTeamManagersData)}
		<BlitzLoading label="Simulating the rest of the season..." />
	{:then [odds, leagueTeamManagers]}
		{#if odds}
			<PlayoffOdds {odds} {leagueTeamManagers} />
		{:else}
			<p class="center">Playoff odds appear once the first week of the season is scored.</p>
		{/if}
	{:catch error}
		<p class="center">Something went wrong: {error.message}</p>
	{/await}
</div>
