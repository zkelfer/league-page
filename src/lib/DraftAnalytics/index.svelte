<script>
	import { waitForAll } from '$lib/utils/helper';
	import LinearProgress from '@smui/linear-progress';
	import DraftFacts from '../Drafts/DraftFacts.svelte';
	import DraftMethodology from '../Drafts/DraftMethodology.svelte';
	import ManagerPerformance from './ManagerPerformance.svelte';
	import BlitzLoading from '$lib/Blitz/BlitzLoading.svelte';
	import { analyzeAllDrafts } from '$lib/utils/helperFunctions/draftAnalysis';

	export let previousDraftsData, leagueTeamManagersData, playersData, playerValuesData;

	let showMethodology = false;

	function toggleMethodology() {
		showMethodology = !showMethodology;
	}
</script>

<style>
	.loading {
		display: block;
		width: 85%;
		max-width: 500px;
		margin: 80px auto;
	}

	h4 {
		text-align: center;
		margin-bottom: 0.5em;
	}

	.subtitle {
		text-align: center;
		color: var(--g666);
		font-size: 0.9em;
		margin-bottom: 2em;
	}

	.methodology-toggle {
		display: flex;
		justify-content: center;
		margin: 1em 0;
	}

	.methodology-btn {
		background: none;
		border: 1px solid var(--g300);
		border-radius: 4px;
		padding: 0.5em 1em;
		color: var(--g555);
		cursor: pointer;
		font-size: 0.85em;
	}

	.methodology-btn:hover {
		background: var(--g50);
	}

	.error-message {
		text-align: center;
		color: var(--text-muted);
		padding: 2em;
	}
</style>

<h4>Draft Analytics</h4>
<p class="subtitle">Historical draft performance analysis for your league</p>

{#await waitForAll(previousDraftsData, leagueTeamManagersData, playersData, playerValuesData)}
	<BlitzLoading label="Loading draft data..." />
{:then [previousDrafts, leagueTeamManagers, {players}, {values: playerValues}]}
	{#if previousDrafts.length && Object.keys(playerValues).length > 0}
		{@const { analyzedDrafts, managerStats, draftFacts } = analyzeAllDrafts(previousDrafts, playerValues, players, leagueTeamManagers, [2021])}

		<div class="methodology-toggle">
			<button class="methodology-btn" on:click={toggleMethodology}>
				{showMethodology ? 'Hide' : 'Show'} Grading Methodology
			</button>
		</div>

		{#if showMethodology}
			<DraftMethodology />
		{/if}

		<DraftFacts {draftFacts} {leagueTeamManagers} />

		<ManagerPerformance {analyzedDrafts} {managerStats} {leagueTeamManagers} />

	{:else if previousDrafts.length === 0}
		<p class="error-message">No previous drafts found.</p>
	{:else}
		<p class="error-message">Unable to load player values for analysis.</p>
	{/if}
{:catch error}
	<p class="error-message">Something went wrong: {error.message}</p>
{/await}
