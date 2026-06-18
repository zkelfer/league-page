<script>
	// Themed shimmer skeleton — replaces plain "Loading…" text + LinearProgress
	// so pages never look broken while Sleeper data loads. Shimmer is disabled
	// automatically under prefers-reduced-motion (see blitz.css).
	export let rows = 4;
	export let label = '';
	export let max = '520px';
	const widths = [96, 78, 88, 70, 92, 64];
</script>

<div class="blitz-loading" style="max-width:{max}" role="status" aria-live="polite">
	{#if label}<p class="blitz-mono label">{label}</p>{/if}
	<span class="sr-only">{label || 'Loading'}</span>
	{#each Array(rows) as _, i}
		<div class="blitz-skeleton bar" style="width:{widths[i % widths.length]}%"></div>
	{/each}
</div>

<style>
	.blitz-loading {
		width: 88%;
		margin: 48px auto;
	}
	.label {
		text-align: center;
		color: var(--text-muted);
		font-size: 0.7rem;
		margin: 0 0 1.1em;
		opacity: 0.85;
	}
	.bar {
		height: 16px;
		margin: 11px auto;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>
