<script>
	// Small reusable "sticker" badge. Pops in once on scroll into view via
	// use:reveal + .blitz-sticker-pop (both reduced-motion gated globally).
	// Render this ONLY when the caller has real data to celebrate:
	//   🔥 fire  = active streak     💀 skull = bench tragedy / low score
	//   👑 crown = current #1
	import { reveal } from '$lib/utils/blitzFx';

	export let icon = '';
	export let title = '';
</script>

<style>
	.blitz-sticker {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		font-size: 1.1em;
		line-height: 1;
		vertical-align: middle;
		filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.35));
		cursor: default;
	}
</style>

{#if icon}
	<span
		class="blitz-sticker blitz-sticker-pop"
		use:reveal
		title={title}
		aria-label={title || undefined}
		role={title ? 'img' : undefined}
	>{icon}</span>
{/if}
