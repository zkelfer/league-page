<script>
	import NavSmall from './NavSmall.svelte';
	import NavLarge from './NavLarge.svelte';
    import { page } from '$app/state';
	import IconButton from '@smui/icon-button';
	import { Icon } from '@smui/common';

	// Theme toggle — Blitz (storm/dark) is the default; choice persists.
	let darkTheme = $state(
		typeof window === "undefined" ||
		(localStorage.getItem("leaguePageTheme") || "dark") !== "light"
	);
	// `isDark` is the NEW desired state — bind:pressed has already flipped
	// darkTheme by the time this fires.
	function switchTheme(isDark) {
		try {
			localStorage.setItem("leaguePageTheme", isDark ? "dark" : "light");
		} catch (e) { /* ignore */ }

		let themeLink = document.head.querySelector("#theme");
		if (isDark) {
			// Back to Blitz dark — drop the light override entirely.
			if (themeLink) themeLink.remove();
			return;
		}
		// Switch to light — insert/point the override at the light stylesheet.
		if (!themeLink) {
			themeLink = document.createElement("link");
			themeLink.rel = "stylesheet";
			themeLink.id = "theme";
		}
		themeLink.href = "/smui.css";
		document.head
			.querySelector('link[href="/smui-dark.css"]')
			.insertAdjacentElement("afterend", themeLink);
	}
</script>

<svelte:head>
	<title>{!page.url.pathname[1] ? 'Home' : page.url.pathname[1].toUpperCase() + page.url.pathname.slice(2)} | League Page</title>
</svelte:head>

<style>
	a {
		display: table;
    	margin: 0 auto;
	}
	nav {
		background-color: var(--blitz-sky-bot);
		position: relative;
		z-index: 2;
		border-bottom: 2px solid var(--border-hot);
		box-shadow: 0 2px 16px 0 rgba(106, 47, 155, 0.55);
	}

	#logo {
		width: 80px;
		display: block;
		margin: 0 auto;
		padding: 10px;
		filter: drop-shadow(0 0 6px rgba(214, 139, 255, 0.5));
	}

    .large {
		display: block;
    }

	.small {
		display: none;
	}

	.container {
		position: absolute;
		top: 0.25em;
		right: 0.25em;
	}

	:global(.lightDark) {
		color: var(--g555)
	}

	@media (max-width: 950px) { /* width of the large navBar */
		.large {
			display: none;
		}

		.small {
			display: block;
		}
	}
</style>

<nav>
	<a href="/"><img id="logo" alt="league logo" src="/badge.png" /></a>

	<div class="container">
		<IconButton
			toggle
			bind:pressed={darkTheme}
			onclick={() => switchTheme(darkTheme)}
			class="lightDark"
		>
			<Icon class="material-icons" on>dark_mode</Icon>
			<Icon class="material-icons">light_mode</Icon>
		</IconButton>
	</div>

	<div class="large">
		<NavLarge />
	</div>

	<div class="small">
		<NavSmall />
	</div>

</nav>
