<script>
	import { Standings } from '#lib/components'
	import PlayoffOdds from '#lib/PlayoffOdds/index.svelte';
	import { waitForAll } from '#lib/utils/helper';

	export let data;
	const {standingsData, leagueTeamManagersData, oddsData} = data;
</script>

<style>
	.holder {
		position: relative;
		z-index: 1;
		text-align: center;
	}
	.oddsHolder {
		width: 95%;
		margin: 10px auto 0;
	}
</style>

<div class="holder">
	<Standings {standingsData} {leagueTeamManagersData} />
	{#await waitForAll(oddsData, leagueTeamManagersData) then [odds, leagueTeamManagers]}
		{#if odds}
			<div class="oddsHolder">
				<PlayoffOdds {odds} {leagueTeamManagers} compact />
			</div>
		{/if}
	{:catch}
		<!-- odds are a bonus; never break the standings page -->
	{/await}
</div>
