<script>
	// "Best Waiver Wire Pickups of All Time" — a leaderboard of players grabbed
	// off waivers/free-agency, ranked by their CURRENT dynasty value. The hook:
	// "you grabbed this stud off the wire for $2 and he's now worth a fortune."
	//
	// REAL DATA ONLY — every row is a real waiver/FA add (from digested Sleeper
	// transactions) joined to a real current FantasyCalc value, computed in
	// getWaiverGems. NO confetti/burst on this page (owner cut confetti).
	import { gotoManager } from '#lib/utils/helper';
	import { reveal, countUp, BLITZ_COLORS, TIMING } from '#lib/utils/blitzFx';

	export let gems = [];
	export let gotAway = [];
	export let leagueTeamManagers;

	const QUESTION = 'managers/question.jpg';

	// Hash the rosterID into the shared Blitz palette for a stable per-manager
	// accent (same pattern Standings/Records use). No per-manager color map.
	const managerColor = (id) => {
		if (id === undefined || id === null) return BLITZ_COLORS[0];
		let h = 0;
		const s = String(id);
		for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
		return BLITZ_COLORS[h % BLITZ_COLORS.length];
	};

	const faabLabel = (faab) =>
		faab && faab > 0 ? `$${faab}` : 'free agent';
</script>

<style>
	.gemsSection {
		width: 100%;
		margin: 8px auto 28px;
		box-sizing: border-box;
	}

	.gemsHeader {
		text-align: center;
		margin: 0 auto 4px;
	}

	.gemsHeader h3 {
		margin: 0;
		font-size: 1.5em;
		font-weight: 800;
		letter-spacing: 0.02em;
		background: linear-gradient(90deg, var(--blitzGold, #FFD24A), var(--blitzOrange, #FF8A00));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}

	.subtitle {
		text-align: center;
		margin: 2px auto 16px;
		color: var(--text-muted, #888);
		font-size: 0.85em;
		font-style: italic;
	}

	.board {
		display: flex;
		flex-direction: column;
		gap: 8px;
		max-width: 760px;
		margin: 0 auto;
	}

	.gemRow {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 14px;
		border-radius: 12px;
		background: var(--fbfbfb, rgba(127, 127, 127, 0.06));
		border: 1px solid var(--border, rgba(127, 127, 127, 0.18));
		border-left: 4px solid var(--row-accent, #FFD24A);
		position: relative;
		transition: box-shadow 0.18s ease, transform 0.18s ease;
		box-sizing: border-box;
	}

	.gemRow:hover {
		box-shadow: 0 0 16px -3px var(--row-accent, transparent);
		transform: translateY(-1px);
	}

	.gemRow.top {
		background: linear-gradient(
			100deg,
			color-mix(in srgb, var(--row-accent, #FFD24A) 16%, transparent),
			var(--fbfbfb, rgba(127, 127, 127, 0.06))
		);
		border-color: var(--row-accent, #FFD24A);
	}

	.rank {
		flex: 0 0 auto;
		width: 28px;
		text-align: center;
		font-weight: 800;
		font-size: 1.05em;
		color: var(--row-accent, #FFD24A);
		position: relative;
	}

	.crown {
		display: inline-block;
		position: absolute;
		top: -16px;
		left: 50%;
		transform: translateX(-50%);
		font-size: 1.1em;
		line-height: 1;
		filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
	}

	.avatarBtn {
		flex: 0 0 auto;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		line-height: 0;
		border-radius: 50%;
	}

	.avatar {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		object-fit: cover;
		border: 0.25px solid var(--border, rgba(127, 127, 127, 0.4));
		display: block;
	}

	.info {
		flex: 1 1 auto;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
	}

	.playerLine {
		display: flex;
		align-items: baseline;
		gap: 8px;
		flex-wrap: wrap;
	}

	.playerName {
		font-weight: 700;
		font-size: 1em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.pos {
		font-size: 0.72em;
		font-weight: 700;
		padding: 1px 6px;
		border-radius: 6px;
		background: var(--row-accent, #FFD24A);
		color: #1a1a1a;
		letter-spacing: 0.03em;
	}

	.context {
		font-size: 0.78em;
		color: var(--text-muted, #888);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.managerName {
		padding: 0;
		border: none;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.managerName:hover {
		text-decoration: underline;
	}

	.badge {
		flex: 0 0 auto;
		font-size: 0.66em;
		font-weight: 700;
		padding: 2px 7px;
		border-radius: 999px;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		white-space: nowrap;
	}
	.badge.kept {
		background: color-mix(in srgb, var(--blitzGreen, #5DFF9F) 24%, transparent);
		color: var(--text, #1f6b3f);
		border: 1px solid color-mix(in srgb, var(--blitzGreen, #5DFF9F) 55%, transparent);
	}
	.badge.gone {
		background: color-mix(in srgb, var(--blitzPink, #FF3CAC) 18%, transparent);
		color: var(--text, #9b1f5e);
		border: 1px solid color-mix(in srgb, var(--blitzPink, #FF3CAC) 50%, transparent);
	}

	.value {
		flex: 0 0 auto;
		text-align: right;
		min-width: 64px;
	}
	.valueNum {
		font-weight: 800;
		font-size: 1.1em;
		font-variant-numeric: tabular-nums;
		color: var(--row-accent, #FFD24A);
	}
	.valueLabel {
		display: block;
		font-size: 0.62em;
		color: var(--text-muted, #888);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	/* ── Ones That Got Away ─────────────────────────────────────────────── */
	.gotAway {
		max-width: 760px;
		margin: 26px auto 0;
		padding: 16px 18px;
		border-radius: 14px;
		border: 1px dashed color-mix(in srgb, var(--blitzPink, #FF3CAC) 55%, transparent);
		background: color-mix(in srgb, var(--blitzPink, #FF3CAC) 7%, transparent);
		box-sizing: border-box;
	}

	.gotAwayHeader {
		text-align: center;
		margin: 0 0 2px;
		font-size: 1.1em;
		font-weight: 800;
		color: var(--blitzPink, #FF3CAC);
	}

	.gotAwaySub {
		text-align: center;
		margin: 0 auto 14px;
		font-size: 0.8em;
		font-style: italic;
		color: var(--text-muted, #888);
	}

	.gotAwayGrid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
		gap: 10px;
	}

	.gotAwayTile {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: 10px;
		background: var(--fbfbfb, rgba(127, 127, 127, 0.08));
		border: 1px solid var(--border, rgba(127, 127, 127, 0.18));
		border-left: 3px solid var(--row-accent, #FF3CAC);
		box-sizing: border-box;
	}

	.gaAvatarBtn {
		flex: 0 0 auto;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		line-height: 0;
		border-radius: 50%;
	}

	.gaAvatar {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		object-fit: cover;
		border: 0.25px solid var(--border, rgba(127, 127, 127, 0.4));
		display: block;
	}

	.gaInfo {
		flex: 1 1 auto;
		min-width: 0;
		display: flex;
		flex-direction: column;
	}

	.gaName {
		font-weight: 700;
		font-size: 0.88em;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.gaMeta {
		font-size: 0.72em;
		color: var(--text-muted, #888);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.gaValue {
		flex: 0 0 auto;
		font-weight: 800;
		font-size: 0.95em;
		font-variant-numeric: tabular-nums;
		color: var(--row-accent, #FF3CAC);
	}

	@media (max-width: 520px) {
		.badge { display: none; }
		.context { white-space: normal; }
		.gemRow { gap: 9px; padding: 9px 11px; }
	}
</style>

{#if gems.length > 0}
	<section class="gemsSection">
		<div class="gemsHeader">
			<h3>Best Waiver Pickups of All Time</h3>
		</div>
		<p class="subtitle">Real waiver &amp; free-agent adds, ranked by current dynasty value</p>

		<div class="board">
			{#each gems as gem, i (gem.playerID)}
				<div
					class="gemRow {i === 0 ? 'top' : ''}"
					style="--row-accent: {managerColor(gem.adderRosterID)};"
					use:reveal={{ delay: i * TIMING.stagger, threshold: 0.1 }}
				>
					<div class="rank">
						{#if i === 0}
							<span class="crown" use:reveal={{ effect: (n) => n.classList.add('blitz-sticker-pop') }} title="Top waiver gem" aria-label="Top waiver gem">👑</span>
						{/if}
						{i + 1}
					</div>

					<button
						type="button"
						class="avatarBtn"
						title="Go to {gem.manager?.name}"
						onclick={() => gotoManager({ leagueTeamManagers, rosterID: gem.adderRosterID, year: gem.season })}
					>
						<img class="avatar" src={gem.manager?.avatar || QUESTION} alt="{gem.manager?.name} avatar" />
					</button>

					<div class="info">
						<div class="playerLine">
							<span class="playerName">{gem.name}</span>
							{#if gem.position}<span class="pos">{gem.position}</span>{/if}
						</div>
						<div class="context">
							<button
								type="button"
								class="managerName"
								onclick={() => gotoManager({ leagueTeamManagers, rosterID: gem.adderRosterID, year: gem.season })}
							>{gem.manager?.name}</button>
							· off waivers · {gem.season} · {faabLabel(gem.faab)}
						</div>
					</div>

					<span class="badge {gem.kept ? 'kept' : 'gone'}">
						{gem.kept ? 'still rostered' : 'let go'}
					</span>

					<div class="value">
						<span class="valueNum" use:countUp={{ value: gem.currentValue }}>{gem.currentValue}</span>
						<span class="valueLabel">value</span>
					</div>
				</div>
			{/each}
		</div>

		{#if gotAway.length > 0}
			<div class="gotAway">
				<div class="gotAwayHeader">Ones That Got Away</div>
				<p class="gotAwaySub">Plucked off the wire, then let go — and now they're worth a fortune</p>
				<div class="gotAwayGrid">
					{#each gotAway as ga, i (ga.playerID)}
						<div
							class="gotAwayTile"
							style="--row-accent: {managerColor(ga.adderRosterID)};"
							use:reveal={{ delay: i * TIMING.stagger, threshold: 0.1 }}
						>
							<button
								type="button"
								class="gaAvatarBtn"
								title="Go to {ga.manager?.name}"
								onclick={() => gotoManager({ leagueTeamManagers, rosterID: ga.adderRosterID, year: ga.season })}
							>
								<img class="gaAvatar" src={ga.manager?.avatar || QUESTION} alt="{ga.manager?.name} avatar" />
							</button>
							<div class="gaInfo">
								<span class="gaName">{ga.name}{ga.position ? ` · ${ga.position}` : ''}</span>
								<span class="gaMeta">{ga.manager?.name} · {ga.season} · {faabLabel(ga.faab)}</span>
							</div>
							<span class="gaValue" use:countUp={{ value: ga.currentValue }}>{ga.currentValue}</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	</section>
{/if}
