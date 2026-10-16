<script>
	import { Awards } from '#lib/components'
	import { waitForAll } from '#lib/utils/helper';
	import LinearProgress from '@smui/linear-progress';
	import BlitzLoading from '#lib/Blitz/BlitzLoading.svelte';

    export let data;
    const {awardsData, teamManagersData} = data;

	// Build per-manager championship counts from the REAL podium data so we can
	// award multi-title managers stacked star pips. roster_ids aren't stable
	// across seasons, so we resolve each champion roster to its manager ID(s)
	// via the teamManagersMap and tally on that stable identity.
	const buildTitleCounts = (podiums, leagueTeamManagers) => {
		const counts = {}; // managerID -> number of titles
		if(!podiums || !leagueTeamManagers?.teamManagersMap) return counts;
		for(const podium of podiums) {
			const yearMap = leagueTeamManagers.teamManagersMap[podium.year];
			const roster = yearMap?.[podium.champion];
			if(!roster?.managers) continue;
			for(const managerID of roster.managers) {
				counts[managerID] = (counts[managerID] || 0) + 1;
			}
		}
		return counts;
	};

	// How many titles the champion of a given podium holds all-time (max across
	// that roster's managers — handles co-owners).
	const championTitleCount = (podium, leagueTeamManagers, titleCounts) => {
		const roster = leagueTeamManagers?.teamManagersMap?.[podium.year]?.[podium.champion];
		if(!roster?.managers) return 1;
		let max = 1;
		for(const managerID of roster.managers) {
			if(titleCounts[managerID] > max) max = titleCounts[managerID];
		}
		return max;
	};
</script>

<style>
    .awards {
        display: block;
        margin: 30px auto;
		width: 95%;
		max-width: 1000px;
		position: relative;
		z-index: 1;
		overflow-y: hidden;
    }

	.loading {
		display: block;
		width: 85%;
		max-width: 500px;
		margin: 80px auto;
	}

	.nothingYet {
		display: block;
		width: 85%;
		max-width: 500px;
		margin: 80px auto;
		text-align: center;
	}
</style>

<div class="awards">
	{#await waitForAll(awardsData, teamManagersData) }
		<BlitzLoading label="Retrieving awards data..." />
	{:then [podiums, leagueTeamManagers] }
		{@const titleCounts = buildTitleCounts(podiums, leagueTeamManagers)}
		{#each podiums as podium, i}
			<Awards
				{podium}
				{leagueTeamManagers}
				isReigning={i === 0}
				championTitles={championTitleCount(podium, leagueTeamManagers, titleCounts)}
			/>
		{:else}
			<p class="nothingYet">No seasons have been completed yet, so no awards have been earned...</p>
		{/each}
	{:catch error}
		<!-- promise was rejected -->
		<p>Something went wrong: {error.message}</p>
	{/await}
</div>
