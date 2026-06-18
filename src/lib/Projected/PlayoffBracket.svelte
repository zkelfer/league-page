<script>
  import BracketView from "./BracketView.svelte";
  export let bracket;
  export let teamFor;
</script>

<section class="block">
  <h2 class="section-title blitz-title">Projected Playoff Bracket</h2>
  <p class="sub">
    Single-elimination, top seeds only — a projection of how the bracket <em
      >could</em
    > shake out.
  </p>
  {#if bracket}
    <BracketView {bracket} {teamFor} variant="playoff" />
  {:else}
    <p class="empty">No projected bracket for this scenario.</p>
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
