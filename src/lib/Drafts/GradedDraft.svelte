<script>
	import DataTable, { Head, Body, Row, Cell } from '@smui/data-table';
	import GradedDraftRow from './GradedDraftRow.svelte';
	import { gotoManager } from '$lib/utils/helper';
	import { getAvatarFromTeamManagers, getTeamNameFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
	import { getGradeColor, formatValue, getDraftName, getDraftTypeDisplay } from '$lib/utils/helperFunctions/draftAnalysis';

	export let analyzedDraft;
	export let leagueTeamManagers;

	const { year, draftType, draftOrder, gradedPicks, teamData } = analyzedDraft;

	// Format draft name based on year
	$: draftName = getDraftName(year);
	$: draftTypeDisplay = getDraftTypeDisplay(year);
</script>

<style>
	.draft-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin: 1.5em auto 0.5em;
		width: 95%;
		max-width: 1200px;
		padding: 0 10px;
	}

	.draft-title {
		font-size: 1.1em;
		color: var(--g333);
		margin: 0;
	}

	.draft-summary {
		display: flex;
		gap: 20px;
		align-items: center;
	}

	.summary-item {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.9em;
		color: var(--g555);
	}

	.summary-label {
		color: var(--g999);
	}

	.grade-badge {
		display: inline-block;
		padding: 2px 8px;
		border-radius: 4px;
		font-weight: bold;
		font-size: 0.85em;
		color: white;
		text-shadow: 0 1px 1px rgba(0,0,0,0.2);
	}

	:global(.gradedDraftBoard) {
		display: block;
		width: 95%;
		margin: 0.5em auto 3em;
		overflow-x: auto;
	}

	:global(.gradedDraftTeam) {
		font-size: 0.8em;
		text-align: center;
		padding: 5px 0;
		background-color: var(--transactHeader);
		white-space: break-spaces;
		line-height: 1em;
		height: 6em;
		vertical-align: initial;
	}

	:global(.gradedDraftBoard table) {
		border-collapse: collapse;
		table-layout: fixed;
		width: 100%;
		min-width: 1200px;
	}

	:global(.gradedDraftBoard td) {
		border-right: 1px solid var(--border);
		height: 10em;
		font-size: 0.7em;
	}

	:global(.gradedDraftBoard td:last-of-type) {
		border-right: none;
	}

	.avatar {
		border-radius: 50%;
		height: 30px;
		width: 30px;
		margin: 0.3em 0;
		border: 0.25px solid var(--border);
	}

	.clickable {
		cursor: pointer;
	}

	.team-grade {
		font-size: 0.75em;
		margin-top: 2px;
	}

	.team-value {
		font-size: 0.7em;
		color: var(--g999);
		margin-top: 1px;
	}
</style>

<div class="draft-header">
	<h6 class="draft-title">{draftName}</h6>
	<div class="draft-summary">
		<span class="summary-item">
			<span class="summary-label">Type:</span>
			<span>{draftTypeDisplay}</span>
		</span>
	</div>
</div>

<DataTable class="gradedDraftBoard">
	<Head>
		<Row>
			{#each draftOrder as rosterId}
				{#if rosterId}
					<Cell class="gradedDraftTeam">
						<img
							class="avatar clickable"
							onclick={() => gotoManager({year, leagueTeamManagers, rosterID: rosterId})}
							src="{getAvatarFromTeamManagers(leagueTeamManagers, rosterId, year)}"
							alt="avatar"
						/>
						<br />
						<span class="clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: rosterId})}>
							{getTeamNameFromTeamManagers(leagueTeamManagers, rosterId, year)}
						</span>
						{#if teamData[rosterId]}
							<div class="team-grade">
								<span class="grade-badge" style="background-color: {getGradeColor(teamData[rosterId].grade)}">
									{teamData[rosterId].grade}
								</span>
							</div>
							<div class="team-value">{formatValue(teamData[rosterId].totalValue)}</div>
						{/if}
					</Cell>
				{/if}
			{/each}
		</Row>
	</Head>
	<Body>
		{#each gradedPicks as roundPicks, row}
			<GradedDraftRow {roundPicks} row={row + 1} {draftType} {leagueTeamManagers} {year} />
		{/each}
	</Body>
</DataTable>
