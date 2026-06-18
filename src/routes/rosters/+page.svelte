<script>
	import LinearProgress from '@smui/linear-progress';
	import BlitzLoading from '$lib/Blitz/BlitzLoading.svelte';
	import { Rosters } from '$lib/components'

	export let data;
	const rostersInfo = data.rostersInfo;
</script>

<style>
	.holder {
		position: relative;
		z-index: 1;
	}
	.loading {
		display: block;
		width: 85%;
		max-width: 500px;
		margin: 80px auto;
	}
</style>

<div class="holder">
	{#await rostersInfo}
		<BlitzLoading label="Retrieving roster data..." />
	{:then [leagueData, rosterData, leagueTeamManagers, playersInfo]}
		<!-- promise was fulfilled -->
		<Rosters {leagueData} {rosterData} {leagueTeamManagers} {playersInfo} /> <!-- displays rosters -->
	{:catch error}
		<!-- promise was rejected -->
		<p>Something went wrong: {error.message}</p>
	{/await}
</div>
