<script>
	import { waitForAll } from '$lib/utils/helper';
	import LinearProgress from '@smui/linear-progress';
	import Button, { Label } from '@smui/button';
	import Draft from './Draft.svelte';
	import GradedDraft from './GradedDraft.svelte';
	import DraftGradeLeaderboard from './DraftGradeLeaderboard.svelte';
	import DraftFacts from './DraftFacts.svelte';
	import DraftMethodology from './DraftMethodology.svelte';
	import { analyzeAllDrafts, getDraftName } from '$lib/utils/helperFunctions/draftAnalysis';

	export let upcomingDraftData, previousDraftsData, leagueTeamManagersData, playersData, playerValuesData;

	let showGrades = false;
	let showMethodology = false;

	function toggleGrades() {
		showGrades = !showGrades;
	}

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
	}

	h6 {
		text-align: center;
	}

	.toggle-container {
		display: flex;
		justify-content: center;
		margin: 1em 0;
	}

	:global(.grade-toggle) {
		min-width: 160px;
	}

	:global(.grade-toggle.active) {
		background-color: var(--RB) !important;
		color: white !important;
	}

	.section-divider {
		margin: 2em 0;
	}

	.methodology-toggle {
		display: flex;
		justify-content: center;
		margin: 0.5em 0;
	}
</style>


{#await waitForAll(upcomingDraftData, leagueTeamManagersData, playersData) }
	<div class="loading">
		<p>Retrieving upcoming draft...</p>
		<br />
		<LinearProgress indeterminate />
	</div>
{:then [upcomingDraft, leagueTeamManagers, {players}] }
	<h4>Upcoming {upcomingDraft.year} Draft</h4>
	<Draft draftData={upcomingDraft} {leagueTeamManagers} year={upcomingDraft.year} {players} />
{:catch error}
	<!-- promise was rejected -->
	<p>Something went wrong: {error.message}</p>
{/await}


{#await waitForAll(previousDraftsData, leagueTeamManagersData, playersData, playerValuesData) }
	<hr />
	<h4>Previous Drafts</h4>
	<div class="loading">
		<p>Retrieving previous drafts...</p>
		<br />
		<LinearProgress indeterminate />
	</div>
{:then [previousDrafts, leagueTeamManagers, {players}, {values: playerValues}] }
	<!-- Don't display anything unless there are previous drafts -->
	{#if previousDrafts.length}
		<hr class="section-divider" />
		<h4>Previous Drafts</h4>

		<div class="toggle-container">
			<Button
				class="grade-toggle {showGrades ? 'active' : ''}"
				variant="outlined"
				onclick={toggleGrades}
			>
				<Label>{showGrades ? 'Standard View' : 'Draft Grades'}</Label>
			</Button>
		</div>

		{#if showGrades && Object.keys(playerValues).length > 0}
			{@const { analyzedDrafts, managerStats, draftFacts } = analyzeAllDrafts(previousDrafts, playerValues, players, leagueTeamManagers, [2021])}

			<div class="methodology-toggle">
				<Button
					variant="text"
					onclick={toggleMethodology}
				>
					<Label>{showMethodology ? 'Hide' : 'Show'} Grading Methodology</Label>
				</Button>
			</div>

			{#if showMethodology}
				<DraftMethodology />
			{/if}

			<DraftGradeLeaderboard {managerStats} {leagueTeamManagers} />

			<DraftFacts {draftFacts} {leagueTeamManagers} />

			{#each analyzedDrafts as analyzedDraft}
				<GradedDraft {analyzedDraft} {leagueTeamManagers} />
			{/each}
		{:else if showGrades}
			<p style="text-align: center; color: #888;">Unable to load player values for grading.</p>
			{#each previousDrafts as previousDraft}
				<h6>{getDraftName(previousDraft.year)}</h6>
				<Draft draftData={previousDraft} previous={true} {leagueTeamManagers} year={previousDraft.year} {players} />
			{/each}
		{:else}
			{#each previousDrafts as previousDraft}
				<h6>{getDraftName(previousDraft.year)}</h6>
				<Draft draftData={previousDraft} previous={true} {leagueTeamManagers} year={previousDraft.year} {players} />
			{/each}
		{/if}
	{/if}
{:catch error}
	<!-- promise was rejected -->
	<p>Something went wrong: {error.message}</p>
{/await}
