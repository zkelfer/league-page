<script>
  import BracketView from "./BracketView.svelte";
  export let bracket;
  export let teamFor;
  export let champion = null; // { rosterId, odds (0–1) } for this scenario

  $: champTeam =
    champion?.rosterId != null ? teamFor?.(champion.rosterId) : null;
  $: champPct =
    champion?.odds != null ? `${Math.round(champion.odds * 100)}%` : null;
</script>

<section class="block">
  <h2 class="section-title blitz-title">Projected Playoff Bracket</h2>
  <p class="sub">
    Single-elimination, top seeds only — a projection of how the bracket <em
      >could</em
    > shake out.
  </p>
  {#if champTeam && champPct}
    <p class="champ-odds">
      Projected champion:
      <b>{champTeam.teamName ?? `Roster ${champion.rosterId}`}</b>
      — <span class="odds">{champPct}</span> title odds in this timeline.
    </p>
  {/if}
  {#if bracket}
    <BracketView
      {bracket}
      {teamFor}
      variant="playoff"
      championOdds={champPct}
    />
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
  .champ-odds {
    margin: 0 0 0.7em;
    padding: 0.55em 0.75em;
    border-radius: var(--radius-sm);
    background: var(--surface-glass);
    border: 1px solid color-mix(in srgb, var(--gold) 40%, var(--border));
    border-left: 4px solid var(--gold);
    color: var(--text);
    font-size: 0.92rem;
    line-height: 1.4;
  }
  .champ-odds .odds {
    font-family: "Roboto Mono", monospace;
    font-weight: 700;
    color: var(--gold);
    text-shadow: var(--glow-gold);
  }
  .empty {
    color: var(--g999);
    font-style: italic;
  }
</style>
