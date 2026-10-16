<script>
	import { Row, Cell } from '@smui/data-table';
	import { reveal, TIMING } from '#lib/utils/blitzFx';
	import { getGradeColor, formatValue } from '#lib/utils/helperFunctions/draftAnalysis';
	import { getTeamNameFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';

	export let roundPicks;
	export let row;
	export let draftType;
	export let leagueTeamManagers;
	export let year;

	// Genuine first-overall pick (1.01): round 1, pick-in-round 1. Auction has no
	// pick order, so it never gets the spotlight glint.
	const isFirstOverall = (pick) => draftType !== 'auction' && row === 1 && pick && pick.pickInRound === 1;

	// Lightweight per-row "dealt card" flip-in, triggered once on reveal.
	const dealIn = (n) => n.querySelectorAll('.gradedDraftCell').forEach((c) => c.classList.add('deal-flip'));
</script>

<style>
	:global(.gradedDraftCell) {
		position: relative;
	}

	/* Grade-coded cells: a dark tint + a bold left stripe in the grade color
	   (lime A+ → pink F), matching the position-coded board. */
	:global(.gradeAPlus) { background-color: rgba(93, 255, 159, 0.16); box-shadow: inset 4px 0 0 0 #5dff9f; }
	:global(.gradeA) { background-color: rgba(60, 224, 255, 0.14); box-shadow: inset 4px 0 0 0 #3ce0ff; }
	:global(.gradeB) { background-color: rgba(88, 167, 255, 0.13); box-shadow: inset 4px 0 0 0 #58a7ff; }
	:global(.gradeC) { background-color: rgba(255, 210, 74, 0.12); box-shadow: inset 4px 0 0 0 #ffd24a; }
	:global(.gradeD) { background-color: rgba(255, 138, 0, 0.15); box-shadow: inset 4px 0 0 0 #ff8a00; }
	:global(.gradeF) { background-color: rgba(255, 60, 172, 0.16); box-shadow: inset 4px 0 0 0 #ff3cac; }
	:global(.gradeNA) { background-color: rgba(122, 79, 142, 0.12); box-shadow: inset 3px 0 0 0 #6a4f8e; }

	.pick-info {
		position: absolute;
		top: 0.2em;
		left: 0.6em;
		font-style: italic;
		color: var(--text-muted);
		font-size: 0.9em;
		z-index: 2;
	}

	.team-name {
		position: absolute;
		top: 1.4em;
		left: 0.6em;
		font-size: 0.75em;
		color: var(--g555);
		max-width: 70%;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		z-index: 2;
	}

	.grade-badge {
		position: absolute;
		top: 0.2em;
		right: 0.3em;
		padding: 1px 5px;
		border-radius: 3px;
		font-weight: bold;
		font-size: 0.85em;
		color: white;
		text-shadow: 0 1px 1px rgba(0,0,0,0.2);
	}

	.playerAvatar {
		display: inline-block;
		position: absolute;
		transform: translate(-50%, -50%);
		left: 50%;
		top: 45%;
		height: 25px;
		width: 25px;
		background-position: center;
		border-radius: 100%;
		background-repeat: no-repeat;
		background-size: auto 25px;
		z-index: 1;
	}

	.name {
		display: block;
		width: 100%;
		text-align: center;
		position: absolute;
		left: 0;
		white-space: break-spaces;
		line-height: 1em;
		bottom: 1.8em;
		color: var(--text);
		font-weight: 600;
		text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
	}

	.value-display {
		display: block;
		width: 100%;
		text-align: center;
		position: absolute;
		left: 0;
		bottom: 0.4em;
		font-size: 0.9em;
	}

	.actual-value {
		color: var(--g444);
		font-weight: 500;
	}

	.voe {
		font-size: 0.85em;
		margin-left: 2px;
	}

	.voe-positive {
		color: var(--RB);
	}

	.voe-negative {
		color: var(--pink);
	}

	.voe-neutral {
		color: var(--g999);
	}

	/* "Dealt card" flip-in for a graded draft row, triggered once via use:reveal.
	   Transform-only + reserved fixed td height => no layout shift. Reduced-motion
	   gated below so nothing animates and every pick stays visible. */
	@keyframes deal-flip {
		0% { transform: perspective(700px) rotateX(-78deg); opacity: 0; }
		60% { transform: perspective(700px) rotateX(8deg); opacity: 1; }
		100% { transform: perspective(700px) rotateX(0); opacity: 1; }
	}
	:global(.gradedDraftCell.deal-flip) {
		animation: deal-flip 0.45s cubic-bezier(0.2, 1, 0.3, 1) both;
		transform-origin: top center;
		backface-visibility: hidden;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.gradedDraftCell.deal-flip) { animation: none !important; transform: none !important; opacity: 1 !important; }
	}
</style>

<Row use={[[reveal, { threshold: 0.05, delay: Math.min(row, 12) * (TIMING.stagger / 3), effect: dealIn }]]}>
	{#each roundPicks as pick}
		{#if pick}
			{@const gradeClass = pick.grade === 'A+' ? 'gradeAPlus' : pick.grade === 'A' ? 'gradeA' : pick.grade === 'B' ? 'gradeB' : pick.grade === 'C' ? 'gradeC' : pick.grade === 'D' ? 'gradeD' : pick.grade === 'F' ? 'gradeF' : 'gradeNA'}
			<Cell
				class="gradedDraftCell {gradeClass}{isFirstOverall(pick) ? ' blitz-glint' : ''}"
				use={isFirstOverall(pick) ? [[reveal, { threshold: 0.05 }]] : []}
			>
				<span class="pick-info">
					{#if draftType === 'auction' && pick.auctionAmount}
						${pick.auctionAmount}
					{:else}
						{row}.{pick.pickInRound}
					{/if}
				</span>

				<span class="team-name">{getTeamNameFromTeamManagers(leagueTeamManagers, pick.rosterId, year)}</span>

				<span class="grade-badge" style="background-color: {getGradeColor(pick.grade)}">
					{pick.grade}
				</span>

				<div
					class="playerAvatar"
					style="{pick.position === 'DEF' ? `background-image: url(https://sleepercdn.com/images/team_logos/nfl/${pick.playerId.toLowerCase()}.png)` : `background-image: url(https://sleepercdn.com/content/nfl/players/thumb/${pick.playerId}.jpg), url(https://sleepercdn.com/images/v2/icons/player_default.webp)`}"
				></div>

				<div class="name">
					{pick.playerName}
					{#if pick.position !== 'DEF'}
						({pick.team})
					{/if}
				</div>

				<div class="value-display">
					<span class="actual-value">{formatValue(pick.actualValue)}</span>
					{#if pick.grade !== 'N/A'}
						<span class="voe {pick.voe > 0 ? 'voe-positive' : pick.voe < 0 ? 'voe-negative' : 'voe-neutral'}">
							{pick.voe >= 0 ? '+' : ''}{formatValue(pick.voe)}
						</span>
					{/if}
				</div>
			</Cell>
		{:else}
			<Cell class="gradedDraftCell gradeNA">&nbsp;</Cell>
		{/if}
	{/each}
</Row>
