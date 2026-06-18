<script>
  import BracketView from "./BracketView.svelte";
  export let bracket;
  export let teamFor;
  export let champion = null; // { rosterId, odds (0–1) } for this scenario
  export let odds = null; // { rosterId: 0-1 } per-team title odds, shown on each bracket team

  $: champTeam =
    champion?.rosterId != null ? teamFor?.(champion.rosterId) : null;
  $: champPct =
    champion?.odds != null ? `${Math.round(champion.odds * 100)}%` : null;
  $: isUpset = champion?.isUpset === true;
</script>

<section class="block">
  <h2 class="section-title blitz-title">Projected Playoff Bracket</h2>
  <p class="sub">
    Single-elimination, top seeds only — this is how the bracket <em
      >actually</em
    > played out in the Grand Finale season the sim drew, upsets and all.
  </p>
  {#if champTeam && champPct}
    <p class="champ-odds" class:upset={isUpset}>
      {#if isUpset}
        <span class="upset-tag blitz-mono">UPSET</span>
        <b>{champTeam.teamName ?? `Roster ${champion.rosterId}`}</b>
        cut down the nets as the {champion.seed}-seed —
        <span class="odds">{champPct}</span> title odds going in.
      {:else}
        Champion this run:
        <b>{champTeam.teamName ?? `Roster ${champion.rosterId}`}</b>
        (the {champion.seed}-seed) — <span class="odds">{champPct}</span> title odds,
        the favorite held.
      {/if}
    </p>
  {/if}
  {#if bracket}
    <BracketView
      {bracket}
      {teamFor}
      {odds}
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
  .champ-odds.upset {
    border-color: color-mix(in srgb, var(--pink) 45%, var(--border));
    border-left-color: var(--pink);
  }
  .champ-odds .odds {
    font-family: "Roboto Mono", monospace;
    font-weight: 700;
    color: var(--gold);
    text-shadow: var(--glow-gold);
  }
  .upset-tag {
    display: inline-block;
    margin-right: 0.4em;
    font-size: 0.6rem;
    letter-spacing: 0.12em;
    color: var(--pink);
    padding: 0.15em 0.55em;
    border: 1px solid color-mix(in srgb, var(--pink) 50%, var(--border));
    border-radius: 999px;
    background: color-mix(in srgb, var(--pink) 10%, var(--surface));
    vertical-align: middle;
  }
  .empty {
    color: var(--g999);
    font-style: italic;
  }
</style>
