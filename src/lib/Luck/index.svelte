<script>
	// Luck Index — all-play records vs actual records. If you'd beaten 8 of 9
	// teams with your score but drew the one team that beat you, that's bad
	// luck; this page keeps the receipts, for this season and all-time.
	import { gotoManager } from '#lib/utils/helper';
	import { getAvatarFromTeamManagers, getTeamFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';
	import { reveal } from '#lib/utils/blitzFx';

	let { current, history, teamManagers } = $props();

	const teamName = (rid, year) => {
		try {
			return getTeamFromTeamManagers(teamManagers, rid, year).name;
		} catch {
			return `Team ${rid}`;
		}
	};
	const avatar = (rid, year) => getAvatarFromTeamManagers(teamManagers, rid, year);
	const signed = (x) => (x > 0 ? '+' : '') + x.toFixed(2);
	const pct = (x) => (x * 100).toFixed(1) + '%';

	const currentYear = $derived(current?.year);
	const rows = $derived(current ? [...current.rows].sort((a, b) => b.luck - a.luck) : []);
	const maxAbs = $derived(Math.max(1, ...rows.map((r) => Math.abs(r.luck))));
	// all-time lists use finished seasons only, so a hot 3-week start can't top them
	const finished = $derived(history.filter((h) => h.year !== currentYear));
	const luckiest = $derived([...finished].sort((a, b) => b.luck - a.luck).slice(0, 5));
	const unluckiest = $derived([...finished].sort((a, b) => a.luck - b.luck).slice(0, 5));
</script>

<style>
	.luck {
		max-width: 900px;
		margin: 0 auto;
	}
	h3 {
		text-align: center;
		margin: 0;
		font-size: 1.5em;
		font-weight: 800;
		background: linear-gradient(90deg, var(--lime, #5dff9f), var(--cyan, #3ce0ff));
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
	.subtitle {
		text-align: center;
		color: var(--text-muted, #888);
		font-size: 0.85em;
		font-style: italic;
		margin: 4px auto 14px;
		max-width: 640px;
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
		text-align: left;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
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
	.meter {
		position: relative;
		width: 160px;
		height: 18px;
	}
	.meter::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 1px;
		background: var(--text-muted, #888);
	}
	.meter div {
		position: absolute;
		top: 3px;
		bottom: 3px;
		border-radius: 4px;
	}
	.good {
		background: var(--lime, #5dff9f);
	}
	.bad {
		background: var(--pink, #ff3cac);
	}
	.lists {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: 16px;
	}
	.card {
		border-radius: var(--radius, 12px);
		border: 1px solid var(--border, rgba(127, 127, 127, 0.25));
		background: var(--surface-glass, rgba(127, 127, 127, 0.06));
		padding: 10px 14px;
	}
	.card h5 {
		margin: 0 0 8px;
		font-size: 1em;
	}
	.card li {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 0;
	}
	.card ol {
		margin: 0;
		padding-left: 18px;
	}
	.muted {
		color: var(--text-muted, #888);
		font-size: 0.85em;
	}
</style>

<section class="luck" use:reveal>
	<h3>Luck Index</h3>
	<p class="subtitle">
		All-play record: how you'd do if you played every team every week. Luck = actual wins minus
		the wins your scores deserved. Positive means the schedule gods owe somebody else.
	</p>

	{#if current}
		<h4>{current.year} — through week {current.completedWeeks}</h4>
		<div class="tableWrap">
			<table>
				<thead>
					<tr>
						<th>Team</th>
						<th class="num">Record</th>
						<th class="num">All-Play</th>
						<th class="num">AP %</th>
						<th class="num">Exp. W</th>
						<th>Luck</th>
						<th class="num" title="Average points scored by the opponents you actually faced">SOS</th>
					</tr>
				</thead>
				<tbody>
					{#each rows as r (r.rosterID)}
						<tr>
							<td>
								<button class="team" onclick={() => gotoManager({ year: current.year, leagueTeamManagers: teamManagers, rosterID: r.rosterID })}>
									<img class="avatar" src={avatar(r.rosterID, current.year)} alt="" />
									{teamName(r.rosterID, current.year)}
								</button>
							</td>
							<td class="num">{r.wins}-{r.losses}{r.ties ? `-${r.ties}` : ''}</td>
							<td class="num">{r.apWins}-{r.apLosses}{r.apTies ? `-${r.apTies}` : ''}</td>
							<td class="num">{pct(r.apPct)}</td>
							<td class="num">{r.expectedWins.toFixed(1)}</td>
							<td>
								<div class="meter" title={signed(r.luck) + ' wins'}>
									{#if r.luck >= 0}
										<div class="good" style="left: 50%; width: {(r.luck / maxAbs) * 50}%"></div>
									{:else}
										<div class="bad" style="right: 50%; width: {(-r.luck / maxAbs) * 50}%"></div>
									{/if}
								</div>
								<span class="muted">{signed(r.luck)}</span>
							</td>
							<td class="num">{r.sos.toFixed(1)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="subtitle">The current season's luck shows up once week 1 is scored.</p>
	{/if}

	{#if finished.length}
		<h4>All-time</h4>
		<div class="lists">
			<div class="card">
				<h5>🍀 Luckiest seasons ever</h5>
				<ol>
					{#each luckiest as r (r.year + '-' + r.rosterID)}
						<li>
							<span>{teamName(r.rosterID, r.year)} <span class="muted">{r.year}, {r.wins}-{r.losses}</span></span>
							<strong>{signed(r.luck)}</strong>
						</li>
					{/each}
				</ol>
			</div>
			<div class="card">
				<h5>🌧️ Unluckiest seasons ever</h5>
				<ol>
					{#each unluckiest as r (r.year + '-' + r.rosterID)}
						<li>
							<span>{teamName(r.rosterID, r.year)} <span class="muted">{r.year}, {r.wins}-{r.losses}</span></span>
							<strong>{signed(r.luck)}</strong>
						</li>
					{/each}
				</ol>
			</div>
		</div>
	{/if}
</section>
