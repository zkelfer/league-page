<script>
	import BlitzLoading from '#lib/Blitz/BlitzLoading.svelte';
	import WeeklyRecap from '#lib/WeeklyRecap/index.svelte';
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
	{#await waitForAll(data.recapData, data.leagueTeamManagersData)}
		<BlitzLoading label="Reviewing the tape..." />
	{:then [recap, teamManagers]}
		{#if recap}
			<WeeklyRecap {recap} {teamManagers} />
		{:else}
			<p class="center">The first recap drops once week 1 is scored.</p>
		{/if}
	{:catch error}
		<p class="center">Something went wrong: {error.message}</p>
	{/await}
</div>
