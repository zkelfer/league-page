<script>
	import { onMount } from 'svelte';
	import { getAwards, getLeagueTeamManagers, getLeagueTransactions, getPlayerValues } from '$lib/utils/helper';
	import { getTeamFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
	import { burst } from '$lib/utils/blitzFx';

	export let leagueName;
	export let intro = '';

	// Real-data marquee facts. Each is optional — only facts we can truthfully
	// compute are shown (no fabricated numbers).
	let facts = [];
	let champLine = '';

	onMount(async () => {
		const out = [];
		try {
			const [podiums, tm] = await Promise.all([getAwards(), getLeagueTeamManagers()]);

			// Seasons deep (real: number of linked seasons)
			const seasons = tm?.teamManagersMap ? Object.keys(tm.teamManagersMap).length : 0;
			if (seasons) out.push(`🏈 ${seasons} SEASON${seasons > 1 ? 'S' : ''} DEEP`);

			// Reigning champion (real)
			if (podiums?.[0]?.champion != null) {
				const champ = getTeamFromTeamManagers(tm, podiums[0].champion, podiums[0].year);
				if (champ?.name) {
					champLine = `${podiums[0].year} CHAMP — ${champ.name}`;
					out.push(`🏆 ${champLine}`);
					// Tier-2: one-shot champion celebration (reduced-motion safe)
					setTimeout(() => burst({ y: 0.32, count: 100 }), 450);
				}
			}
		} catch (e) { /* facts are best-effort */ }

		// All-time trade count (real)
		try {
			const tx = await getLeagueTransactions();
			const trades = Array.isArray(tx?.transactions) ? tx.transactions.filter((t) => t.type === 'trade').length : 0;
			if (trades) out.push(`💰 ${trades} ALL-TIME TRADES`);
		} catch (e) { /* ignore */ }

		// Hottest 30-day FantasyCalc riser (real — exists in the offseason)
		try {
			const { values } = await getPlayerValues();
			let best = null;
			for (const k in values) {
				const v = values[k];
				if (v && typeof v.trend30Day === 'number' && (!best || v.trend30Day > best.trend30Day)) best = v;
			}
			if (best && best.trend30Day > 0) out.push(`🔥 30-DAY RISER — ${best.name} +${best.trend30Day.toLocaleString('en-US')}`);
		} catch (e) { /* ignore */ }

		out.push(`⚡ ${leagueName.toUpperCase()}`);
		facts = out;
	});
</script>

<style>
	.hero {
		text-align: center;
		padding: 2.4em 1em 1.6em;
		background:
			radial-gradient(ellipse 90% 120% at 50% -20%, rgba(214, 139, 255, 0.22), transparent 60%),
			linear-gradient(180deg, rgba(90, 26, 143, 0.35), rgba(20, 4, 31, 0));
		border-bottom: 1px solid var(--border);
	}
	.wordmark {
		font-size: clamp(2.1rem, 6vw, 4.2rem);
		line-height: 0.98;
		margin: 0 auto;
		max-width: 14ch;
		transform: skewX(var(--skew));
		display: inline-block;
	}
	.tagline {
		margin: 1em auto 0.2em;
		max-width: 600px;
		color: var(--text-muted);
		font-size: 0.95rem;
		line-height: 1.45;
		padding: 0 1em;
	}
	.chips { margin-top: 0.9em; display: flex; gap: 0.5em; justify-content: center; flex-wrap: wrap; }
	.marquee-wrap { margin-top: 0; }
	/* duplicate the track so the scroll loops seamlessly */
	.track-inner { display: inline-block; }
</style>

<div class="hero blitz-hero">
	<span class="wordmark blitz-wordmark">{leagueName}</span>
	{#if intro}
		<p class="tagline">{@html intro}</p>
	{/if}
	<div class="chips">
		<span class="blitz-chip">⚡ Dynasty</span>
		{#if champLine}<span class="blitz-chip">🏆 Reigning: {champLine}</span>{/if}
	</div>
</div>

{#if facts.length}
	<div class="blitz-marquee marquee-wrap" role="marquee" aria-label="League facts">
		<div class="blitz-marquee__track">
			<span class="track-inner">{#each facts as f}<span>{f}</span>{/each}</span>
			<span class="track-inner" aria-hidden="true">{#each facts as f}<span>{f}</span>{/each}</span>
		</div>
	</div>
{/if}
