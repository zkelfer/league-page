<script>
	import { getGradeColor, formatValue, getDraftName } from '$lib/utils/helperFunctions/draftAnalysis';
	import { getTeamNameFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';

	export let draftFacts;
	export let leagueTeamManagers;
</script>

<style>
	.draft-facts {
		margin: 2em auto;
		width: 95%;
		max-width: 1100px;
	}

	.facts-title {
		text-align: center;
		margin-bottom: 1em;
		font-size: 1.2em;
		color: var(--g333);
	}

	.facts-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 1em;
	}

	.fact-card {
		background: var(--fff);
		border-radius: 8px;
		padding: 1em;
		box-shadow: 0 2px 6px rgba(0,0,0,0.08);
	}

	.fact-card h6 {
		margin: 0 0 0.75em;
		font-size: 0.85em;
		color: var(--g666);
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}

	.fact-content {
		display: flex;
		flex-direction: column;
		gap: 0.4em;
	}

	.player-name {
		font-size: 1.05em;
		font-weight: 600;
		color: var(--g333);
	}

	.pick-info {
		font-size: 0.85em;
		color: var(--g555);
	}

	.pick-position {
		font-weight: 500;
		color: var(--RB);
	}

	.voe {
		font-family: 'Roboto Mono', monospace;
		font-size: 0.9em;
	}

	.voe.positive {
		color: var(--lime);
	}

	.voe.negative {
		color: var(--pink);
	}

	.grade-badge {
		display: inline-block;
		padding: 2px 6px;
		border-radius: 4px;
		font-weight: bold;
		font-size: 0.75em;
		color: white;
		text-shadow: 0 1px 1px rgba(0,0,0,0.2);
		margin-left: 6px;
	}

	.manager-name {
		font-size: 0.8em;
		color: var(--g666);
	}

	.stat-value {
		font-size: 1.3em;
		font-weight: 700;
		color: var(--RB);
	}

	.stat-label {
		font-size: 0.85em;
		color: var(--g555);
	}

	.section-title {
		margin: 2em 0 1em;
		font-size: 1em;
		color: var(--g444);
		border-bottom: 1px solid var(--g200);
		padding-bottom: 0.5em;
	}

	.list-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
		gap: 1.5em;
	}

	.list-section {
		margin-bottom: 1em;
	}

	.list-section h6 {
		margin: 0 0 0.75em;
		font-size: 0.9em;
		color: var(--g444);
	}

	.pick-list {
		display: flex;
		flex-direction: column;
		gap: 0.4em;
	}

	.pick-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.5em 0.75em;
		background: var(--g50);
		border-radius: 4px;
		font-size: 0.85em;
	}

	.pick-row-left {
		display: flex;
		align-items: center;
		gap: 0.75em;
	}

	.pick-row-pos {
		font-weight: 600;
		color: var(--g444);
		min-width: 40px;
	}

	.pick-row-player {
		font-weight: 500;
	}

	.pick-row-year {
		color: var(--g666);
		font-size: 0.9em;
	}

	.pick-row-voe {
		font-family: 'Roboto Mono', monospace;
		font-weight: 500;
	}

	.draft-class-list {
		display: flex;
		flex-direction: column;
		gap: 0.5em;
	}

	.draft-class-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.6em 1em;
		background: var(--g50);
		border-radius: 4px;
	}

	.draft-class-row.rank-1 {
		background: rgba(60, 224, 255, 0.1);
	}

	.draft-class-row.rank-2 {
		background: rgba(60, 224, 255, 0.05);
	}

	.draft-class-year {
		font-weight: 600;
		font-size: 1em;
	}

	.draft-class-stats {
		display: flex;
		gap: 1.5em;
		align-items: center;
	}

	.draft-class-stat {
		text-align: right;
	}

	.draft-class-stat-value {
		font-weight: 600;
		font-size: 0.95em;
	}

	.draft-class-stat-label {
		font-size: 0.7em;
		color: var(--g666);
		text-transform: uppercase;
	}

	.position-stats {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
		gap: 0.5em;
		margin-top: 0.5em;
	}

	.position-stat {
		background: var(--g50);
		padding: 0.5em;
		border-radius: 4px;
		text-align: center;
	}

	.position-stat-pos {
		font-weight: 600;
		font-size: 0.9em;
		color: var(--RB);
	}

	.position-stat-value {
		font-size: 0.85em;
		color: var(--g555);
	}
</style>

<div class="draft-facts">
	<h5 class="facts-title">Draft Facts & Statistics</h5>

	<div class="facts-grid">
		{#if draftFacts.allTimeBestPick}
			<div class="fact-card">
				<h6>Best Pick Ever (by VOE)</h6>
				<div class="fact-content">
					<span class="player-name">
						{draftFacts.allTimeBestPick.playerName}
						<span class="grade-badge" style="background-color: {getGradeColor(draftFacts.allTimeBestPick.grade)}">
							{draftFacts.allTimeBestPick.grade}
						</span>
					</span>
					<span class="pick-info">
						<span class="pick-position">{draftFacts.allTimeBestPick.round}.{String(draftFacts.allTimeBestPick.pickInRound).padStart(2, '0')}</span>
						in {draftFacts.allTimeBestPick.draftYear}
					</span>
					<span class="voe positive">+{formatValue(draftFacts.allTimeBestPick.voe)} vs expected</span>
					<span class="manager-name">
						{getTeamNameFromTeamManagers(leagueTeamManagers, draftFacts.allTimeBestPick.rosterId, draftFacts.allTimeBestPick.draftYear)}
					</span>
				</div>
			</div>
		{/if}

		{#if draftFacts.allTimeWorstPick}
			<div class="fact-card">
				<h6>Worst Pick Ever (by VOE)</h6>
				<div class="fact-content">
					<span class="player-name">
						{draftFacts.allTimeWorstPick.playerName}
						<span class="grade-badge" style="background-color: {getGradeColor(draftFacts.allTimeWorstPick.grade)}">
							{draftFacts.allTimeWorstPick.grade}
						</span>
					</span>
					<span class="pick-info">
						<span class="pick-position">{draftFacts.allTimeWorstPick.round}.{String(draftFacts.allTimeWorstPick.pickInRound).padStart(2, '0')}</span>
						in {draftFacts.allTimeWorstPick.draftYear}
					</span>
					<span class="voe negative">{formatValue(draftFacts.allTimeWorstPick.voe)} vs expected</span>
					<span class="manager-name">
						{getTeamNameFromTeamManagers(leagueTeamManagers, draftFacts.allTimeWorstPick.rosterId, draftFacts.allTimeWorstPick.draftYear)}
					</span>
				</div>
			</div>
		{/if}

		{#if draftFacts.bestAvgPositionExcluding101}
			<div class="fact-card">
				<h6>Best Slot (excl. 1.01)</h6>
				<div class="fact-content">
					<span class="stat-value">{draftFacts.bestAvgPositionExcluding101.position}</span>
					<span class="stat-label">Avg value: {formatValue(draftFacts.bestAvgPositionExcluding101.avgValue)}</span>
					<span class="stat-label">Total: {formatValue(draftFacts.bestAvgPositionExcluding101.totalValue)} ({draftFacts.bestAvgPositionExcluding101.count} picks)</span>
				</div>
			</div>
		{/if}

		{#if draftFacts.worstAvgPosition}
			<div class="fact-card">
				<h6>Worst Slot (by avg)</h6>
				<div class="fact-content">
					<span class="stat-value">{draftFacts.worstAvgPosition.position}</span>
					<span class="stat-label">Avg value: {formatValue(draftFacts.worstAvgPosition.avgValue)}</span>
					<span class="stat-label">Total: {formatValue(draftFacts.worstAvgPosition.totalValue)} ({draftFacts.worstAvgPosition.count} picks)</span>
				</div>
			</div>
		{/if}
	</div>

	{#if draftFacts.draftClassRankings && draftFacts.draftClassRankings.length > 0}
		<h6 class="section-title">Draft Class Rankings (by avg pick value)</h6>
		<div class="draft-class-list">
			{#each draftFacts.draftClassRankings as draftClass, idx}
				<div class="draft-class-row {idx === 0 ? 'rank-1' : ''} {idx === 1 ? 'rank-2' : ''}">
					<span class="draft-class-year">#{idx + 1} - {getDraftName(draftClass.year)}</span>
					<div class="draft-class-stats">
						<div class="draft-class-stat">
							<div class="draft-class-stat-value">{Math.round(draftClass.avgValue).toLocaleString('en-US')}</div>
							<div class="draft-class-stat-label">Avg/Pick</div>
						</div>
						<div class="draft-class-stat">
							<div class="draft-class-stat-value">{formatValue(draftClass.totalValue)}</div>
							<div class="draft-class-stat-label">Total</div>
						</div>
						<div class="draft-class-stat">
							<div class="draft-class-stat-value">{draftClass.pickCount}</div>
							<div class="draft-class-stat-label">Picks</div>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	{#if draftFacts.bestPositionsByTotalValue && draftFacts.bestPositionsByTotalValue.length > 0}
		<h6 class="section-title">Best Slots by Total Value Produced</h6>
		<div class="position-stats">
			{#each draftFacts.bestPositionsByTotalValue.slice(0, 10) as pos}
				<div class="position-stat">
					<div class="position-stat-pos">{pos.position}</div>
					<div class="position-stat-value">{formatValue(pos.totalValue)}</div>
				</div>
			{/each}
		</div>
	{/if}

	<div class="list-grid">
		{#if draftFacts.biggestSteals.length > 0}
			<div class="list-section">
				<h6 class="section-title">Biggest Steals (Rd 3+ above draft avg)</h6>
				<div class="pick-list">
					{#each draftFacts.biggestSteals.slice(0, 5) as pick}
						<div class="pick-row">
							<div class="pick-row-left">
								<span class="pick-row-pos">{pick.round}.{String(pick.pickInRound).padStart(2, '0')}</span>
								<span class="pick-row-player">{pick.playerName}</span>
								<span class="pick-row-year">({pick.draftYear})</span>
							</div>
							<span class="pick-row-voe positive">+{formatValue(pick.vsDraftAvg)}</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}

		{#if draftFacts.biggestBusts.length > 0}
			<div class="list-section">
				<h6 class="section-title">Biggest Busts (Rd 1-2 below draft avg)</h6>
				<div class="pick-list">
					{#each draftFacts.biggestBusts.slice(0, 5) as pick}
						<div class="pick-row">
							<div class="pick-row-left">
								<span class="pick-row-pos">{pick.round}.{String(pick.pickInRound).padStart(2, '0')}</span>
								<span class="pick-row-player">{pick.playerName}</span>
								<span class="pick-row-year">({pick.draftYear})</span>
							</div>
							<span class="pick-row-voe negative">{formatValue(pick.vsDraftAvg)}</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</div>
</div>
