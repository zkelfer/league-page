<script>
	import { tabs } from '$lib/utils/tabs';
	import Tab, { Icon, Label } from '@smui/tab';
	import List, { Item, Graphic, Text, Separator } from '@smui/list';
	import TabBar from '@smui/tab-bar';
    import { page } from '$app/state';
	import { goto, preloadData } from '$app/navigation';
	import { enableBlog, managers } from '$lib/utils/leagueInfo';

	let active = $state(tabs.find(tab => tab.dest == page.url.pathname || (tab.nest && tab.children.find(subTab => subTab.dest == page.url.pathname))));

	// Which dropdown (by key) is currently open — supports multiple nested tabs.
	let openKey = $state(null);
	let nestRefs = {};

	let width = $state();
	let height = $state();
	let left = $state();

	$effect(() => {
		const el = openKey ? nestRefs[openKey] : null;
		if (!el || !el.getBoundingClientRect) return;
		const r = el.getBoundingClientRect();
		height = r.bottom - r.top + 1;
		left = r.left;
		width = r.right - r.left;
	});

	const toggleNest = (key) => {
		openKey = openKey === key ? null : key;
	};
	const closeAll = () => { openKey = null; };

	const subGoto = (dest) => {
		closeAll();
		if (dest.startsWith('http')) {
			window.location = dest;
		} else {
			goto(dest);
		}
	};

	const openTab = $derived(openKey ? tabs.find(t => t.key === openKey) : null);
	const openChildren = $derived(openTab?.children ?? []);
	const visibleChildCount = $derived(
		openChildren.filter(c => c.label !== 'Managers' || managers.length).length
	);
</script>

<style>
    :global(.navBar) {
		display: inline-flex;
		position: relative;
    	justify-content: center;
		z-index: 6; /* keep tabs clickable above the close-overlay so dropdowns can switch directly */
    }

	:global(.navBar .material-icons) {
		font-size: 1.4em;
		height: 22px;
		width: 20px;
	}

	/* tighter tabs so the expanded top-level menu fits without overflow */
	:global(.navBar .mdc-tab) {
		padding-left: 14px;
		padding-right: 14px;
	}
	:global(.navBar .mdc-tab__text-label) {
		font-size: 0.82em;
		letter-spacing: 0.01em;
	}

	.parent {
		position: relative;
	}

	.subMenu {
		overflow-y: hidden;
		display: block;
		position: absolute;
		z-index: 5;
		min-width: 215px; /* so labels fit even under a narrow tab (e.g. Teams) */
		background-color: var(--fff);
		transition: all 0.4s;
	}

	:global(.subMenu .subText) {
		white-space: nowrap;
	}

	.overlay {
		display: block;
		position: absolute;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		height: 100vh;
		z-index: 4;
	}

	:global(.mdc-deprecated-list) {
		padding: 0;
	}

	:global(.subText) {
		font-size: 0.8em;
	}

	:global(.dontDisplay) {
		display: none;
	}
</style>

<div tabindex="0" role="button" class="overlay" style="display: {openKey ? "block" : "none"};" onclick={closeAll}></div>

<div class="parent">
	<TabBar class="navBar" {tabs} key={(tab) => tab.key} bind:active>
		{#snippet tab(tab)}
			{#if tab.nest}
				<div bind:this={nestRefs[tab.key]}>
					<Tab
						{tab}
						minWidth
						onclick={() => toggleNest(tab.key)}
					>
						<Icon class="material-icons">{tab.icon}</Icon>
						<Label>{tab.label}</Label>
					</Tab>
				</div>
			{:else}
				<Tab
					class="{tab.label == 'Blog' && !enableBlog ? 'dontDisplay' : ''}"
					{tab}
					onTouchstart={() => preloadData(tab.dest)}
					onMouseover={() => preloadData(tab.dest)}
					href={tab.dest}
					minWidth
				>
					<Icon class="material-icons">{tab.icon}</Icon>
					<Label>{tab.label}</Label>
				</Tab>
			{/if}
		{/snippet}
	</TabBar>
	<div class="subMenu" style="max-height: {openKey ? 49 * visibleChildCount - 1 : 0}px; width: {width}px; top: {height}px; left: {left}px; box-shadow: 0 0 {openKey ? "3px" : "0"} 0 var(--border-hot); border: {openKey ? "1px" : "0"} solid var(--border-hot); border-top: none;">
		<List>
			{#each openChildren as subTab, ix}
				{#if subTab.label == 'Managers'}
					<Item class="{managers.length ? '' : 'dontDisplay'}" onSMUIAction={() => subGoto(subTab.dest)} ontouchstart={() => preloadData(subTab.dest)} onmouseover={() => preloadData(subTab.dest)}>
						<Graphic class="material-icons">{subTab.icon}</Graphic>
						<Text class="subText">{subTab.label}</Text>
					</Item>
					{#if ix != openChildren.length - 1}
						<Separator />
					{/if}
				{:else}
					<Item onSMUIAction={() => subGoto(subTab.dest)} ontouchstart={() => {if(subTab.label != 'Go to Sleeper') preloadData(subTab.dest)}} onmouseover={() => {if(subTab.label != 'Go to Sleeper') preloadData(subTab.dest)}}>
						<Graphic class="material-icons">{subTab.icon}</Graphic>
						<Text class="subText">{subTab.label}</Text>
					</Item>
					{#if ix != openChildren.length - 1}
						<Separator />
					{/if}
				{/if}
			{/each}
		</List>
	</div>
</div>
