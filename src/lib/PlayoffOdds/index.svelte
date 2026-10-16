<script>
	// Live playoff odds — Monte Carlo over the REAL remaining schedule, with every
	// completed game locked in. Computed client-side from Sleeper on each visit
	// (see helperFunctions/liveOdds.js), so it is never stale.
	import { gotoManager } from '#lib/utils/helper';
	import { getAvatarFromTeamManagers, getTeamFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';
	import { reveal } from '#lib/utils/blitzFx';

	let { odds, leagueTeamManagers, compact = false } = $props();

	const teamName = (rid) => {
		try {
			return getTeamFromTeamManagers(leagueTeamManagers, rid, odds.year).name;
		} catch {
			return `Team ${rid}`;
		}
	};
	const avatar = (rid) => getAvatarFromTeamManagers(leagueTeamManagers, rid, odds.year);
	const fmt = (p) => (p >= 99.95 ? '>99.9' : p > 0 && p < 0.1 ? '<0.1' : p.toFixed(1));
	const rows = $derived(compact ? odds.teams.slice(0, odds.playoffTeams + 1) : odds.teams);
</script>

<style>
	.odds {
		max-width: 900px;
		margin: 0 auto 28px;
		text-align: left;
	}
	h3 {
		text-align: center;
		margin: 0;
		font-size: 1.5em;
		font-weight: 800;
		background: linear-gradient(90deg, var(--gold, #ffd24a), var(--orange, #ff8a00));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	.subtitle {
		text-align: center;
		color: var(--text-muted, #888);
		font-size: 0.85em;
		font-style: italic;
		margin: 4px auto 14px;
	}
	.tableWrap {
		overflow-x: auto;
		border-radius: var(--radius, 12px);
		border: 1px solid var(--border, rgba(127, 127, 127, 0.25));
		background: var(--surface-glass, rgba(127, 127, 127, 0.06));
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9em;
	}
	th,
	td {
		padding: 8px 10px;
		white-space: nowrap;
	}
	th {
		font-size: 0.75em;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--text-muted, #888);
		border-bottom: 1px solid var(--border, rgba(127, 127, 127, 0.25));
	}
	td.num,
	th.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	tr.cut td {
		border-top: 2px dashed var(--gold, #ffd24a);
	}
	.team {
		display: flex;
		align-items: center;
		gap: 8px;
		cursor: pointer;
		background: none;
		border: none;
		color: inherit;
		font: inherit;
		padding: 0;
		text-align: left;
	}
	.avatar {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		object-fit: cover;
	}
	.bar {
		position: relative;
		min-width: 110px;
		height: 20px;
		border-radius: 6px;
		background: color-mix(in srgb, var(--text-muted, #888) 15%, transparent);
		overflow: hidden;
	}
	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		background: linear-gradient(90deg, var(--cyan, #3ce0ff), var(--lime, #5dff9f));
	}
	.bar span {
		position: relative;
		display: block;
		text-align: right;
		padding-right: 6px;
		font-weight: 700;
		line-height: 20px;
		font-size: 0.85em;
		color: var(--text, inherit);
	}
	.tag {
		font-size: 0.7em;
		font-weight: 800;
		padding: 1px 6px;
		border-radius: 999px;
		margin-left: 4px;
	}
	.in {
		background: color-mix(in srgb, var(--lime, #5dff9f) 30%, transparent);
	}
	.out {
		background: color-mix(in srgb, var(--pink, #ff3cac) 30%, transparent);
	}
	.foot {
		text-align: center;
		color: var(--text-muted, #888);
		font-size: 0.75em;
		margin-top: 8px;
	}
	.foot a {
		font-weight: 700;
	}
</style>

<section class="odds" use:reveal>
	<h3>{odds.year} Playoff Odds</h3>
	<p class="subtitle">
		{odds.sims.toLocaleString()} simulations of the last {odds.remainingWeeks} regular-season
		week{odds.remainingWeeks === 1 ? '' : 's'} and the playoffs, after week {odds.completedWeeks}
	</p>
	<div class="tableWrap">
		<table>
			<thead>
				<tr>
					<th>Team</th>
					<th class="num">Record</th>
					<th class="num">Proj W</th>
					<th>Playoffs</th>
					<th class="num">Bye</th>
					<th class="num">Title</th>
					{#if !compact}
						<th class="num">🚽 Toilet</th>
						<th class="num" title="Average points per game of remaining opponents">Rem. SOS</th>
					{/if}
				</tr>
			</thead>
			<tbody>
				{#each rows as t, i (t.rosterID)}
					<tr class:cut={i === odds.playoffTeams}>
						<td>
							<button
								class="team"
								onclick={() => gotoManager({ year: odds.year, leagueTeamManagers, rosterID: t.rosterID })}
							>
								<img class="avatar" src={avatar(t.rosterID)} alt="" />
								{teamName(t.rosterID)}
								<!-- 0% in 10k sims isn't mathematical elimination, so only label once the regular season is over -->
								{#if odds.remainingWeeks === 0 && t.lockedIn}<span class="tag in">IN</span>{/if}
								{#if odds.remainingWeeks === 0 && t.lockedOut}<span class="tag out">OUT</span>{/if}
							</button>
						</td>
						<td class="num">{t.wins}-{t.losses}</td>
						<td class="num">{t.projWins.toFixed(1)}</td>
						<td>
							<div class="bar">
								<div class="fill" style="width: {t.playoffs}%"></div>
								<span>{fmt(t.playoffs)}%</span>
							</div>
						</td>
						<td class="num">{fmt(t.bye)}%</td>
						<td class="num">{fmt(t.title)}%</td>
						{#if !compact}
							<td class="num">{fmt(t.toilet)}%</td>
							<td class="num">{t.remainingSOS == null ? '—' : t.remainingSOS.toFixed(1)}</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<p class="foot">
		Each team's weekly score is drawn around its points per game, pulled toward the league
		average early in the season. Dashed line = playoff cut ({odds.playoffTeams} teams, top
		{odds.byes} get byes).
		{#if compact}<a href="/playoff-odds">Full odds →</a>{/if}
	</p>
</section>
