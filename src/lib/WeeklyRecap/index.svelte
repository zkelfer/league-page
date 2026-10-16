<script>
	// Weekly Recap — auto-built from Sleeper every visit: awards, scoreboard,
	// strength of schedule and manager tendencies. If the weekly-refresh job has
	// written an AI recap for this week (src/lib/data/recaps/<year>-wkNN.json),
	// it's shown on top; otherwise a template write-up built from the same facts.
	import { gotoManager } from '#lib/utils/helper';
	import { getAvatarFromTeamManagers, getTeamFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';
	import { reveal } from '#lib/utils/blitzFx';

	let { recap, teamManagers } = $props();

	const aiRecaps = import.meta.glob('/src/lib/data/recaps/*.json', { eager: true, import: 'default' });
	const ai = $derived(
		aiRecaps[`/src/lib/data/recaps/${recap.year}-wk${String(recap.week).padStart(2, '0')}.json`] || null,
	);

	const name = (rid) => {
		try {
			return getTeamFromTeamManagers(teamManagers, rid, recap.year).name;
		} catch {
			return `Team ${rid}`;
		}
	};
	const avatar = (rid) => getAvatarFromTeamManagers(teamManagers, rid, recap.year);
	const pts = (x) => (x ?? 0).toFixed(2);
	const a = $derived(recap.awards);

	const summary = $derived.by(() => {
		const s = [];
		if (a.high) s.push(`${name(a.high.rosterID)} put up the week's best score with ${pts(a.high.points)}.`);
		if (a.blowout)
			s.push(
				`The biggest beatdown: ${name(a.blowout.winner.rosterID)} over ${name(a.blowout.loser.rosterID)} by ${pts(a.blowout.margin)}.`,
			);
		if (a.nailBiter && a.nailBiter !== a.blowout)
			s.push(
				`Closest game: ${name(a.nailBiter.winner.rosterID)} edged ${name(a.nailBiter.loser.rosterID)} by just ${pts(a.nailBiter.margin)}.`,
			);
		if (a.unluckiestLoss)
			s.push(`${name(a.unluckiestLoss.rosterID)} scored ${pts(a.unluckiestLoss.points)} and still lost. Brutal.`);
		if (a.benchBoss?.benchLeft > 0)
			s.push(`${name(a.benchBoss.rosterID)} left ${pts(a.benchBoss.benchLeft)} points on the bench.`);
		if (a.low) s.push(`And ${name(a.low.rosterID)} brought up the rear with ${pts(a.low.points)}.`);
		return s.join(' ');
	});

	const cards = $derived(
		[
			a.high && { icon: '🔥', title: 'High score', rid: a.high.rosterID, value: pts(a.high.points) },
			a.low && { icon: '🧊', title: 'Low score', rid: a.low.rosterID, value: pts(a.low.points) },
			a.blowout && { icon: '💥', title: 'Biggest blowout', rid: a.blowout.winner.rosterID, value: `+${pts(a.blowout.margin)}`, note: `over ${name(a.blowout.loser.rosterID)}` },
			a.nailBiter && { icon: '😬', title: 'Nail-biter', rid: a.nailBiter.winner.rosterID, value: `+${pts(a.nailBiter.margin)}`, note: `over ${name(a.nailBiter.loser.rosterID)}` },
			a.benchBoss && { icon: '🪑', title: 'Left on the bench', rid: a.benchBoss.rosterID, value: pts(a.benchBoss.benchLeft), note: `could have scored ${pts(a.benchBoss.optimal)}` },
			a.unluckiestLoss && { icon: '🌧️', title: 'Unluckiest loss', rid: a.unluckiestLoss.rosterID, value: pts(a.unluckiestLoss.points), note: 'highest score to lose' },
			a.luckiestWin && { icon: '🍀', title: 'Luckiest win', rid: a.luckiestWin.rosterID, value: pts(a.luckiestWin.points), note: 'lowest score to win' },
			a.mvp && { icon: '⭐', title: 'Player of the week', rid: a.mvp.rosterID, value: pts(a.mvp.points), note: `${a.mvp.name} (${a.mvp.pos}${a.mvp.team ? ', ' + a.mvp.team : ''})` },
			a.bestPickup && { icon: '💎', title: 'Best pickup', rid: a.bestPickup.rosterID, value: pts(a.bestPickup.points), note: `${a.bestPickup.name}${a.bestPickup.faab ? ` for $${a.bestPickup.faab}` : ''}${a.bestPickup.started ? '' : ' (on the bench!)'}` },
		].filter(Boolean),
	);

	const weeks = $derived(Array.from({ length: recap.completedWeeks }, (_, i) => i + 1));
</script>

<style>
	.recap {
		max-width: 960px;
		margin: 0 auto;
	}
	h3 {
		text-align: center;
		margin: 0;
		font-size: 1.6em;
		font-weight: 800;
		background: linear-gradient(90deg, var(--pink, #ff3cac), var(--orange, #ff8a00));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}
	h4 {
		margin: 26px 0 8px;
		text-align: center;
		font-size: 1.15em;
		font-weight: 700;
		letter-spacing: 0.01em;
	}
	.weeks {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		margin: 12px auto 16px;
	}
	.weeks a {
		min-width: 30px;
		text-align: center;
		padding: 3px 8px;
		border-radius: 8px;
		border: 1px solid var(--border, rgba(127, 127, 127, 0.25));
		text-decoration: none;
		color: inherit;
		font-weight: 700;
	}
	.weeks a.active {
		background: var(--orange, #ff8a00);
		border-color: var(--orange, #ff8a00);
		color: #fff;
	}
	.story {
		border-radius: var(--radius, 12px);
		border: 1px solid var(--border, rgba(127, 127, 127, 0.25));
		background: var(--surface-glass, rgba(127, 127, 127, 0.06));
		padding: 14px 18px;
		line-height: 1.55;
	}
	.story h5 {
		margin: 0 0 6px;
		font-size: 1.1em;
	}
	.story p {
		margin: 6px 0;
	}
	.byline {
		color: var(--text-muted, #888);
		font-size: 0.75em;
		font-style: italic;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: 10px;
		margin-top: 14px;
	}
	.card {
		display: flex;
		gap: 10px;
		align-items: center;
		padding: 10px 12px;
		border-radius: var(--radius-sm, 9px);
		border: 1px solid var(--border, rgba(127, 127, 127, 0.25));
		background: var(--surface-glass, rgba(127, 127, 127, 0.06));
		cursor: pointer;
		color: inherit;
		font: inherit;
		text-align: left;
	}
	.card .icon {
		font-size: 1.6em;
	}
	.card .label {
		font-size: 0.7em;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--text-muted, #888);
	}
	.card .who {
		font-weight: 700;
	}
	.card .val {
		font-weight: 800;
		color: var(--gold, #ffd24a);
	}
	.card .note {
		font-size: 0.75em;
		color: var(--text-muted, #888);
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
		padding: 7px 10px;
		white-space: nowrap;
		text-align: left;
	}
	th {
		font-size: 0.75em;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--text-muted, #888);
		border-bottom: 1px solid var(--border, rgba(127, 127, 127, 0.25));
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.win {
		font-weight: 800;
	}
	.avatar {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		object-fit: cover;
		vertical-align: middle;
		margin-right: 6px;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 16px;
	}
</style>

<section class="recap" use:reveal>
	<h3>{recap.year} Week {recap.week} Recap</h3>
	<nav class="weeks" aria-label="Choose week">
		{#each weeks as w}
			<a href="?week={w}" class:active={w === recap.week}>{w}</a>
		{/each}
	</nav>

	<div class="story">
		{#if ai}
			<h5>{ai.headline}</h5>
			{#each ai.paragraphs || [] as p}
				<p>{p}</p>
			{/each}
			<p class="byline">Written by the league's AI beat reporter from this week's Sleeper data.</p>
		{:else}
			<p>{summary}</p>
		{/if}
	</div>

	<div class="grid">
		{#each cards as c (c.title)}
			<button class="card" onclick={() => gotoManager({ year: recap.year, leagueTeamManagers: teamManagers, rosterID: c.rid })}>
				<span class="icon">{c.icon}</span>
				<span>
					<div class="label">{c.title}</div>
					<div class="who">{name(c.rid)} <span class="val">{c.value}</span></div>
					{#if c.note}<div class="note">{c.note}</div>{/if}
				</span>
			</button>
		{/each}
	</div>

	<h4>Scoreboard</h4>
	<div class="tableWrap">
		<table>
			<thead>
				<tr><th>Winner</th><th class="num">Score</th><th>Loser</th><th class="num">Score</th><th class="num">Margin</th></tr>
			</thead>
			<tbody>
				{#each recap.games as g}
					<tr>
						<td class="win"><img class="avatar" src={avatar(g.winner.rosterID)} alt="" />{name(g.winner.rosterID)}</td>
						<td class="num win">{pts(g.winner.points)}</td>
						<td><img class="avatar" src={avatar(g.loser.rosterID)} alt="" />{name(g.loser.rosterID)}</td>
						<td class="num">{pts(g.loser.points)}</td>
						<td class="num">{pts(g.margin)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	<div class="cols">
		<div>
			<h4>Strength of schedule (thru wk {recap.week})</h4>
			<div class="tableWrap">
				<table>
					<thead><tr><th>Team</th><th class="num" title="Avg points scored by your opponents">Opp PPG</th><th class="num">Record</th></tr></thead>
					<tbody>
						{#each recap.sos as r (r.rosterID)}
							<tr>
								<td>{name(r.rosterID)}</td>
								<td class="num">{r.sos.toFixed(1)}</td>
								<td class="num">{r.wins}-{r.losses}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
		<div>
			<h4>Manager tendencies ({recap.year})</h4>
			<div class="tableWrap">
				<table>
					<thead><tr><th>Team</th><th class="num">Trades</th><th class="num">Adds</th><th class="num">FAAB</th><th>Hunts</th></tr></thead>
					<tbody>
						{#each recap.tendencies as t (t.rosterID)}
							<tr>
								<td>{name(t.rosterID)}</td>
								<td class="num">{t.trades}</td>
								<td class="num">{t.adds}</td>
								<td class="num">${t.faab}</td>
								<td>{t.topPosition || '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</section>
