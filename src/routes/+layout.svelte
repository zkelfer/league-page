<!-- __layout.svelte -->
<script>
	import { Nav, Footer } from "#lib/components"
    import { dev, browser } from '$app/environment';
    import { inject } from '@vercel/analytics';
    import { onMount, onDestroy } from 'svelte';
    import { afterNavigate } from '$app/navigation';
    import { reducedMotion, initKonami, TIMING } from '#lib/utils/blitzFx';

    if (browser) inject({ mode: dev ? 'development' : 'production', framework: 'sveltekit' });

    let wipeEl;
    let firstNav = true;

    // One-shot lightning wipe overlay on each client navigation (skip the
    // initial mount and reduced-motion users). reveal/CSS already gate motion,
    // but we also early-return here so the timer never runs needlessly.
    afterNavigate(() => {
        if (firstNav) { firstNav = false; return; }
        if (!browser || reducedMotion() || !wipeEl) return;
        wipeEl.classList.remove('go');
        // force reflow so re-adding the class restarts the animation
        void wipeEl.offsetWidth;
        wipeEl.classList.add('go');
        setTimeout(() => wipeEl && wipeEl.classList.remove('go'), TIMING.wipe + 20);
    });

    let off = () => {};
    onMount(() => { off = initKonami(); });
    onDestroy(() => off());
</script>

<main>
    <Nav /> <!-- adds the nav (small and large) -->

    <slot />

    <Footer /> <!-- adds the footer -->
</main>

<!-- single global route-transition lightning wipe overlay -->
<div class="blitz-wipe" bind:this={wipeEl} aria-hidden="true"></div>
