<script>
	import { getGradeColor, formatValue, getDraftName } from '$lib/utils/helperFunctions/draftAnalysis';
	import { getAvatarFromTeamManagers, getTeamNameFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
	import { gotoManager } from '$lib/utils/helper';

	export let analyzedDrafts;
	export let managerStats;
	export let leagueTeamManagers;

	// Get all years from analyzed drafts (excluding 2021 startup)
	$: draftYears = analyzedDrafts
		.filter(d => d.draftType === 'linear')
		.map(d => d.year)
		.sort((a, b) => a - b);

	// Build manager performance data over time
	$: managerPerformanceData = buildManagerPerformance(analyzedDrafts, managerStats, draftYears);

	function buildManagerPerformance(drafts, stats, years) {
		const performance = [];

		for (const rosterId of Object.keys(stats)) {
			const managerData = {
				rosterId,
				totalValue: stats[rosterId].totalValue,
				avgGrade: stats[rosterId].avgGrade,
				totalPicks: stats[rosterId].totalPicks,
				yearlyData: {}
			};

			// Get data for each year
			for (const year of years) {
				const draft = drafts.find(d => d.year == year);
				if (draft && draft.teamData[rosterId]) {
					managerData.yearlyData[year] = {
						grade: draft.teamData[rosterId].grade,
						totalValue: draft.teamData[rosterId].totalValue,
						pickCount: draft.teamData[rosterId].pickCount
					};
				} else {
					managerData.yearlyData[year] = null;
				}
			}

			performance.push(managerData);
		}

		// Sort by total value
		performance.sort((a, b) => b.totalValue - a.totalValue);
		return performance;
	}

	// Calculate trend (improving, declining, stable)
	function getTrend(yearlyData, years) {
		const grades = years
			.map(y => yearlyData[y])
			.filter(d => d !== null)
			.map(d => d.grade);

		if (grades.length < 2) return 'stable';

		const gradeValues = { 'A+': 5, 'A': 4, 'B+': 3.5, 'B': 3, 'C': 2, 'D': 1, 'F': 0 };
		const firstHalf = grades.slice(0, Math.ceil(grades.length / 2));
		const secondHalf = grades.slice(Math.ceil(grades.length / 2));

		const avgFirst = firstHalf.reduce((sum, g) => sum + (gradeValues[g] || 2), 0) / firstHalf.length;
		const avgSecond = secondHalf.reduce((sum, g) => sum + (gradeValues[g] || 2), 0) / secondHalf.length;

		if (avgSecond - avgFirst > 0.5) return 'improving';
		if (avgFirst - avgSecond > 0.5) return 'declining';
		return 'stable';
	}

	function getTrendIcon(trend) {
		if (trend === 'improving') return '📈';
		if (trend === 'declining') return '📉';
		return '➡️';
	}
</script>

<style>
	.performance-section {
		margin: 3em auto;
		width: 95%;
		max-width: 1200px;
	}

	.section-title {
		text-align: center;
		margin-bottom: 1.5em;
		font-size: 1.2em;
		color: var(--g333);
	}

	.performance-table {
		width: 100%;
		overflow-x: auto;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9em;
	}

	th {
		background: var(--transactHeader);
		padding: 0.75em 0.5em;
		text-align: center;
		font-weight: 600;
		border-bottom: 2px solid var(--g200);
		white-space: nowrap;
	}

	th.manager-col {
		text-align: left;
		min-width: 180px;
	}

	th.year-col {
		min-width: 70px;
	}

	td {
		padding: 0.6em 0.5em;
		text-align: center;
		border-bottom: 1px solid var(--g100);
	}

	tr:hover {
		background: var(--g50);
	}

	.manager-cell {
		display: flex;
		align-items: center;
		gap: 10px;
		cursor: pointer;
	}

	.avatar {
		border-radius: 50%;
		height: 32px;
		width: 32px;
		border: 1px solid var(--g200);
	}

	.manager-info {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
	}

	.manager-name {
		font-weight: 500;
		color: var(--g333);
	}

	.manager-stats {
		font-size: 0.8em;
		color: var(--g666);
	}

	.grade-cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
	}

	.grade-badge {
		display: inline-block;
		padding: 3px 10px;
		border-radius: 4px;
		font-weight: bold;
		font-size: 0.85em;
		color: white;
		text-shadow: 0 1px 1px rgba(0,0,0,0.2);
	}

	.grade-value {
		font-size: 0.75em;
		color: var(--g666);
	}

	.empty-cell {
		color: var(--g400);
		font-style: italic;
	}

	.total-cell {
		font-weight: 600;
	}

	.avg-grade-cell {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
	}

	.trend {
		font-size: 1.1em;
	}

	.rank {
		font-weight: 700;
		color: var(--g444);
		width: 30px;
	}

	.rank-1 {
		color: #FFD700;
	}

	.rank-2 {
		color: #C0C0C0;
	}

	.rank-3 {
		color: #CD7F32;
	}
</style>

<div class="performance-section">
	<h5 class="section-title">Manager Draft Performance Over Time</h5>

	<div class="performance-table">
		<table>
			<thead>
				<tr>
					<th class="rank">#</th>
					<th class="manager-col">Manager</th>
					{#each draftYears as year}
						<th class="year-col">{year}</th>
					{/each}
					<th>Total Value</th>
					<th>Avg Grade</th>
				</tr>
			</thead>
			<tbody>
				{#each managerPerformanceData as manager, idx}
					<tr>
						<td class="rank {idx === 0 ? 'rank-1' : ''} {idx === 1 ? 'rank-2' : ''} {idx === 2 ? 'rank-3' : ''}">{idx + 1}</td>
						<td>
							<div class="manager-cell" on:click={() => gotoManager({leagueTeamManagers, rosterID: manager.rosterId})}>
								<img
									class="avatar"
									src="{getAvatarFromTeamManagers(leagueTeamManagers, manager.rosterId)}"
									alt="avatar"
								/>
								<div class="manager-info">
									<span class="manager-name">{getTeamNameFromTeamManagers(leagueTeamManagers, manager.rosterId)}</span>
									<span class="manager-stats">{manager.totalPicks} picks</span>
								</div>
							</div>
						</td>
						{#each draftYears as year}
							<td>
								{#if manager.yearlyData[year]}
									<div class="grade-cell">
										<span class="grade-badge" style="background-color: {getGradeColor(manager.yearlyData[year].grade)}">
											{manager.yearlyData[year].grade}
										</span>
										<span class="grade-value">{formatValue(manager.yearlyData[year].totalValue)}</span>
									</div>
								{:else}
									<span class="empty-cell">-</span>
								{/if}
							</td>
						{/each}
						<td class="total-cell">{formatValue(manager.totalValue)}</td>
						<td>
							<div class="avg-grade-cell">
								<span class="grade-badge" style="background-color: {getGradeColor(manager.avgGrade)}">
									{manager.avgGrade}
								</span>
								<span class="trend">{getTrendIcon(getTrend(manager.yearlyData, draftYears))}</span>
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
