<script>
  // Reusable single-elim bracket renderer for both the playoff and toilet bowl.
  export let bracket; // { seeds:[rosterId], rounds:[[{home,away,winner}]], champion }
  export let teamFor; // (rosterId) => roster
  export let variant = "playoff"; // 'playoff' | 'toilet'
  export let championOdds = null; // formatted "49%" win probability (playoff only)
  export let odds = null; // { rosterId: 0-1 } — per-team odds shown on each bracket team (title % / poop %)

  const defaultAvatar =
    "https://sleepercdn.com/images/v2/icons/player_default.webp";

  const pct = (rid) =>
    odds && odds[rid] != null ? `${Math.round(odds[rid] * 100)}%` : null;

  $: rounds = bracket?.rounds ?? [];
  $: champion = bracket?.champion;
  $: seeds = bracket?.seeds ?? [];

  const seedOf = (rid) => {
    const i = seeds.indexOf(rid);
    return i >= 0 ? i + 1 : null;
  };

  const roundLabel = (idx, total) => {
    const fromEnd = total - idx;
    if (fromEnd === 1) return variant === "toilet" ? "Sewer Final" : "Final";
    if (fromEnd === 2)
      return variant === "toilet" ? "Sewer Semis" : "Semifinals";
    return `Round ${idx + 1}`;
  };
</script>

<div class="bracket" class:toilet={variant === "toilet"}>
  {#each rounds as round, ri}
    <div class="round">
      <div class="round-label blitz-mono">{roundLabel(ri, rounds.length)}</div>
      <div class="matches">
        {#each round as m}
          {@const home = teamFor(m.home)}
          {@const away = teamFor(m.away)}
          <div class="match">
            <div class="side" class:winner={m.winner === m.home}>
              {#if seedOf(m.home)}<span class="seed">{seedOf(m.home)}</span
                >{/if}
              <span
                class="av"
                style="background-image:url('{home?.avatar ??
                  defaultAvatar}'), url('{defaultAvatar}')"
              ></span>
              <span class="nm">{home?.teamName ?? `Roster ${m.home}`}</span>
              {#if pct(m.home)}<span class="odds blitz-mono">{pct(m.home)}</span
                >{/if}
              {#if m.winner === m.home}<span class="chk" aria-label="advances"
                  >✓</span
                >{/if}
            </div>
            <div class="vs">vs</div>
            <div class="side" class:winner={m.winner === m.away}>
              {#if seedOf(m.away)}<span class="seed">{seedOf(m.away)}</span
                >{/if}
              <span
                class="av"
                style="background-image:url('{away?.avatar ??
                  defaultAvatar}'), url('{defaultAvatar}')"
              ></span>
              <span class="nm">{away?.teamName ?? `Roster ${m.away}`}</span>
              {#if pct(m.away)}<span class="odds blitz-mono">{pct(m.away)}</span
                >{/if}
              {#if m.winner === m.away}<span class="chk" aria-label="advances"
                  >✓</span
                >{/if}
            </div>
          </div>
        {/each}
      </div>
    </div>
  {/each}

  {#if champion != null}
    {@const champ = teamFor(champion)}
    <div class="round champ-col">
      <div class="round-label blitz-mono">
        {variant === "toilet" ? "Projected Last Place" : "Projected Champion"}
      </div>
      <div class="champ-card" class:toilet={variant === "toilet"}>
        <div class="crown" aria-hidden="true">
          {variant === "toilet" ? "🚽" : "🏆"}
        </div>
        <span
          class="champ-av"
          style="background-image:url('{champ?.avatar ??
            defaultAvatar}'), url('{defaultAvatar}')"
        ></span>
        <div class="champ-name">{champ?.teamName ?? `Roster ${champion}`}</div>
        <div class="champ-mgr">{champ?.managerName ?? ""}</div>
        {#if variant === "toilet"}
          {#if pct(champion)}
            <div class="champ-odds toilet-odds blitz-mono">
              {pct(champion)} to finish dead last
            </div>
          {/if}
          <div class="champ-tag blitz-mono">the punishment seat</div>
        {:else}
          {#if championOdds}
            <div class="champ-odds blitz-mono">{championOdds} title odds</div>
          {/if}
          <div class="champ-tag blitz-mono">projected to cut down the nets</div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .bracket {
    display: flex;
    gap: 1.1em;
    overflow-x: auto;
    padding: 0.4em 0.1em 0.6em;
    align-items: stretch;
  }
  .round {
    display: flex;
    flex-direction: column;
    gap: 0.6em;
    justify-content: center;
    min-width: 190px;
  }
  .round-label {
    font-size: 0.62rem;
    color: var(--text-muted);
    letter-spacing: 0.12em;
  }
  .matches {
    display: flex;
    flex-direction: column;
    gap: 0.9em;
    justify-content: space-around;
    flex: 1;
  }
  .match {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 0.5em 0.6em;
    box-shadow: inset 4px 0 0 0 var(--cyan);
  }
  .toilet .match {
    box-shadow: inset 4px 0 0 0 var(--orange);
  }
  .side {
    display: flex;
    align-items: center;
    gap: 0.45em;
    padding: 0.2em 0;
    color: var(--text-muted);
  }
  .side.winner {
    color: var(--text);
    font-weight: 700;
  }
  .seed {
    flex: 0 0 auto;
    width: 1.3em;
    height: 1.3em;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.62rem;
    border-radius: 4px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--g999);
  }
  .av {
    flex: 0 0 auto;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background-size: cover;
    background-position: center;
    border: 1px solid var(--border);
  }
  .nm {
    flex: 1;
    font-size: 0.82rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .odds {
    flex: 0 0 auto;
    font-size: 0.64rem;
    color: var(--gold);
    font-weight: 700;
    letter-spacing: 0.02em;
  }
  .toilet .odds {
    color: var(--orange);
  }
  .toilet-odds {
    color: var(--orange) !important;
  }
  .chk {
    color: var(--lime);
    font-weight: 700;
  }
  .vs {
    text-align: center;
    font-size: 0.6rem;
    color: var(--g999);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin: 0.1em 0;
  }

  .champ-col {
    justify-content: center;
  }
  .champ-card {
    text-align: center;
    padding: 1em 0.9em;
    border-radius: var(--radius);
    background: var(--surface-glass);
    border: 2px solid var(--gold);
    box-shadow: 0 0 18px rgba(255, 210, 74, 0.25);
    min-width: 170px;
  }
  .champ-card.toilet {
    border-color: var(--orange);
    box-shadow: 0 0 18px rgba(217, 111, 0, 0.25);
  }
  .crown {
    font-size: 1.6rem;
    line-height: 1;
  }
  .champ-av {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background-size: cover;
    background-position: center;
    margin: 0.4em auto 0.3em;
    border: 2px solid var(--gold);
    display: block;
  }
  .champ-card.toilet .champ-av {
    border-color: var(--orange);
  }
  .champ-name {
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    font-weight: 700;
    color: var(--text);
  }
  .champ-mgr {
    font-size: 0.74rem;
    color: var(--g999);
  }
  .champ-odds {
    margin-top: 0.4em;
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--gold);
    letter-spacing: 0.04em;
  }
  .champ-tag {
    margin-top: 0.3em;
    font-size: 0.58rem;
    color: var(--text-muted);
  }
</style>
