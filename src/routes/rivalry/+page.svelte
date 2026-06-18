<script>
	import BlitzLoading from '$lib/Blitz/BlitzLoading.svelte';
	import { Rivalry, HeadToHead } from '$lib/components'
	import { waitForAll } from '$lib/utils/helper';

	export let data;
	const {
        leagueTeamManagerData,
        playersData,
        transactionsData,
        recordsData,
        headToHeadData,
        playerOne,
        playerTwo,
        view,
    } = data;

	// Two views on one page: 1-on-1 Rivalry and the all-time Head-to-Head matrix.
	let activeView = (view === 'h2h') ? 'h2h' : 'rivalry';
</script>

<style>
	.holder {
		position: relative;
		z-index: 1;
	}
	.viewToggle {
		display: flex;
		justify-content: center;
		gap: 0;
		margin: 1.5em auto 0.5em;
		max-width: 380px;
		border: 1px solid var(--border);
		border-radius: 999px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.viewToggle button {
		flex: 1 1 50%;
		font-family: 'Oswald', sans-serif;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		font-size: 0.85em;
		font-weight: 600;
		color: var(--text-muted);
		background: transparent;
		border: none;
		padding: 0.6em 1em;
		cursor: pointer;
		transition: all 0.15s ease;
	}
	.viewToggle button.active {
		color: #1a0526;
		background: linear-gradient(180deg, #ffb04a, var(--orange));
	}
	.viewToggle button:not(.active):hover {
		color: var(--cyan);
	}
</style>

<div class="holder">
	<div class="viewToggle" role="tablist" aria-label="Rivalry views">
		<button role="tab" aria-selected={activeView === 'rivalry'} class:active={activeView === 'rivalry'} onclick={() => activeView = 'rivalry'}>⚔️ Rivalry</button>
		<button role="tab" aria-selected={activeView === 'h2h'} class:active={activeView === 'h2h'} onclick={() => activeView = 'h2h'}>▦ Head-to-Head</button>
	</div>

	{#if activeView === 'rivalry'}
		{#await waitForAll(leagueTeamManagerData, playersData, transactionsData, recordsData)}
			<BlitzLoading label="Gathering information..." />
		{:then [leagueTeamManagers, playersInfo, transactionsInfo, recordsInfo]}
			<Rivalry {leagueTeamManagers} {playersInfo} {transactionsInfo} {recordsInfo} {playerOne} {playerTwo} />
		{:catch error}
			<p style="text-align:center;">Something went wrong: {error.message}</p>
		{/await}
	{:else}
		<HeadToHead {headToHeadData} />
	{/if}
</div>
