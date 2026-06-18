<script>
  import BracketView from "./BracketView.svelte";
  export let bracket;
  export let teamFor;
  export let odds = null; // { rosterId: 0-1 } chance of finishing dead last
</script>

<section class="block">
  <h2 class="section-title blitz-title toilet-title">The Toilet Bowl</h2>
  <p class="sub">
    The race to the bottom, purely for <b>punishment</b>. The "winner" here is
    projected to finish <b>dead last</b> — no draft reward (the No. 1 pick comes
    from standings). Each team's poop&nbsp;% is its chance of bottoming out.
  </p>
  {#if bracket}
    <BracketView {bracket} {teamFor} {odds} variant="toilet" />
  {:else}
    <p class="empty">No projected toilet bowl for this scenario.</p>
  {/if}
</section>

<style>
  .block {
    margin: 2em 0;
  }
  .section-title {
    margin: 0 0 0.15em;
    font-size: 1.5rem;
  }
  .toilet-title {
    color: var(--orange);
    text-shadow: 0 0 12px rgba(217, 111, 0, 0.25);
  }
  .sub {
    margin: 0 0 0.7em;
    color: var(--text-muted);
    font-size: 0.9rem;
  }
  .empty {
    color: var(--g999);
    font-style: italic;
  }
</style>
