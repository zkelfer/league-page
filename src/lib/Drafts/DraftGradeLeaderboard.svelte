<script>
	import DataTable, { Head, Body, Row, Cell } from '@smui/data-table';
	import { getGradeColor, formatValue } from '$lib/utils/helperFunctions/draftAnalysis';
	import { getAvatarFromTeamManagers, getTeamNameFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
	import { gotoManager } from '$lib/utils/helper';

	export let managerStats;
	export let leagueTeamManagers;

	// Sort managers by total value (best drafters first)
	$: sortedManagers = Object.values(managerStats)
		.filter(m => m.drafts > 0)
		.sort((a, b) => b.totalValue - a.totalValue);
</script>

<style>
	.leaderboard {
		margin: 2em auto 3em;
		width: 95%;
		max-width: 900px;
	}

	.leaderboard-title {
		text-align: center;
		margin-bottom: 1em;
		font-size: 1.2em;
		color: var(--g333);
	}

	:global(.leaderboardTable) {
		width: 100%;
	}

	:global(.leaderboardTable table) {
		width: 100%;
	}

	.rank {
		font-weight: bold;
		color: var(--g444);
		width: 40px;
		text-align: center;
	}

	.manager-cell {
		display: flex;
		align-items: center;
		gap: 10px;
		cursor: pointer;
	}

	.avatar {
		border-radius: 50%;
		height: 30px;
		width: 30px;
		border: 0.25px solid var(--border);
	}

	.manager-name {
		font-weight: 500;
	}

	.grade-badge {
		display: inline-block;
		padding: 2px 8px;
		border-radius: 4px;
		font-weight: bold;
		font-size: 0.9em;
		color: white;
		text-shadow: 0 1px 1px rgba(0,0,0,0.2);
	}

	.drafts-col {
		text-align: center;
		color: var(--g555);
	}

	.value-col {
		text-align: right;
		font-family: 'Roboto Mono', monospace;
		font-size: 0.9em;
	}

	.best-pick {
		font-size: 0.85em;
		color: var(--g555);
	}

	.best-pick-player {
		font-weight: 500;
	}

	.best-pick-voe {
		color: var(--RB);
		font-size: 0.85em;
	}

	:global(.leaderboardTable .mdc-data-table__header-cell) {
		background-color: var(--transactHeader);
		font-weight: 600;
	}

	:global(.leaderboardTable .mdc-data-table__row:nth-child(1) .mdc-data-table__cell) {
		background-color: rgba(60, 224, 255, 0.08);
	}

	:global(.leaderboardTable .mdc-data-table__row:nth-child(2) .mdc-data-table__cell) {
		background-color: rgba(60, 224, 255, 0.04);
	}

	:global(.leaderboardTable .mdc-data-table__row:nth-child(3) .mdc-data-table__cell) {
		background-color: rgba(60, 224, 255, 0.02);
	}
</style>

<div class="leaderboard">
	<h5 class="leaderboard-title">Best Drafters - All Time</h5>
	<DataTable class="leaderboardTable">
		<Head>
			<Row>
				<Cell>#</Cell>
				<Cell>Manager</Cell>
				<Cell>Drafts</Cell>
				<Cell>Avg Grade</Cell>
				<Cell>Total Value</Cell>
				<Cell>Best Pick</Cell>
			</Row>
		</Head>
		<Body>
			{#each sortedManagers as manager, index}
				<Row>
					<Cell class="rank">{index + 1}</Cell>
					<Cell>
						<div class="manager-cell" onclick={() => gotoManager({leagueTeamManagers, rosterID: manager.rosterId})}>
							<img
								class="avatar"
								src="{getAvatarFromTeamManagers(leagueTeamManagers, manager.rosterId)}"
								alt="avatar"
							/>
							<span class="manager-name">{getTeamNameFromTeamManagers(leagueTeamManagers, manager.rosterId)}</span>
						</div>
					</Cell>
					<Cell class="drafts-col">{manager.drafts}</Cell>
					<Cell>
						<span class="grade-badge" style="background-color: {getGradeColor(manager.avgGrade)}">
							{manager.avgGrade}
						</span>
					</Cell>
					<Cell class="value-col">{formatValue(manager.totalValue)}</Cell>
					<Cell>
						{#if manager.bestPick}
							<div class="best-pick">
								<span class="best-pick-player">{manager.bestPick.playerName}</span>
								<span class="best-pick-voe">(+{formatValue(manager.bestPick.voe)})</span>
							</div>
						{:else}
							<span class="best-pick">-</span>
						{/if}
					</Cell>
				</Row>
			{/each}
		</Body>
	</DataTable>
</div>
