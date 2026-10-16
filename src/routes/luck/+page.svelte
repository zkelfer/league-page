<script>
	import BlitzLoading from '#lib/Blitz/BlitzLoading.svelte';
	import Luck from '#lib/Luck/index.svelte';

	let { data } = $props();
</script>

<style>
	#main {
		position: relative;
		z-index: 1;
		margin: 30px auto;
		width: 95%;
		max-width: 1000px;
	}
	.center {
		text-align: center;
	}
</style>

<div id="main">
	{#await data.luckData}
		<BlitzLoading label="Auditing the schedule gods..." />
	{:then { current, history, teamManagers }}
		<Luck {current} {history} {teamManagers} />
	{:catch error}
		<p class="center">Something went wrong: {error.message}</p>
	{/await}
</div>
