<script>
  import BracketView from "./BracketView.svelte";
  export let bracket;
  export let teamFor;
</script>

<section class="block">
  <h2 class="section-title blitz-title toilet-title">The Toilet Bowl</h2>
  <p class="sub">
    The race to the bottom. The "winner" here is projected <b>dead last</b> — and
    would be first on the clock for the No. 1 pick. Flush with pride.
  </p>
  {#if bracket}
    <BracketView {bracket} {teamFor} variant="toilet" />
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
