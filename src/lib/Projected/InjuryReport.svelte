<script>
  // PER-SCENARIO injury report — ramps up as the variance dial moves toward
  // Madness. Each entry:
  // { id, name, position, rosterId, teamName, managerName, missRate (0–1), meanGamesMissed }
  export let report = [];
  export let teamFor; // (rosterId) => roster object (for avatar fallback)

  const defaultAvatar =
    "https://sleepercdn.com/images/v2/icons/player_default.webp";

  const fmtPct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
  const fmtGames = (v) => (Number(v) || 0).toFixed(1);

  // Highest-risk players first so the panel leads with the scary ones.
  $: sorted = [...(report ?? [])].sort(
    (a, b) => (b.missRate ?? 0) - (a.missRate ?? 0),
  );
  const riskTier = (v) => {
    const n = Number(v) || 0;
    if (n >= 0.25) return "high";
    if (n >= 0.12) return "med";
    return "low";
  };
</script>

{#if sorted.length}
  <section class="injreport">
    <div class="head">
      <span class="kicker blitz-mono">This Timeline</span>
      <h2 class="section-title blitz-title">Injury Report</h2>
    </div>
    <p class="sub">
      Who the sim's injury bug is eyeing in <em>this</em> run — the rates climb as
      you crank the dial toward Madness.
    </p>

    <div class="grid">
      {#each sorted as p (p.id ?? p.name)}
        {@const t = teamFor?.(p.rosterId)}
        <article class="inj" style="--r:{Math.round((p.missRate ?? 0) * 100)}">
          <div class="inj-top">
            <span
              class="av"
              style="background-image:url('{t?.avatar ??
                defaultAvatar}'), url('{defaultAvatar}')"
            ></span>
            <span class="who">
              <span class="pname">{p.name}</span>
              <span class="meta">
                {#if p.position}<span class="pos">{p.position}</span>{/if}
                <span class="team">{p.teamName ?? `Roster ${p.rosterId}`}</span>
              </span>
            </span>
            <span class="rate t-{riskTier(p.missRate)} blitz-mono"
              >{fmtPct(p.missRate)}</span
            >
          </div>
          <div class="bar-track" aria-hidden="true">
            <div
              class="bar-fill t-{riskTier(p.missRate)}"
              style="width:{Math.min(100, Math.round((p.missRate ?? 0) * 100))}%"
            ></div>
          </div>
          <p class="line">
            misses 3+ games in <b>{fmtPct(p.missRate)}</b> of sims
            <span class="dim">(~{fmtGames(p.meanGamesMissed)} games)</span>
          </p>
        </article>
      {/each}
    </div>
    <p class="footnote blitz-mono">Projected · not real injuries</p>
  </section>
{/if}

<style>
  .injreport {
    margin: 2em 0;
  }
  .head {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.5em 0.7em;
  }
  .kicker {
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--pink);
    padding: 0.18em 0.6em;
    border: 1px solid color-mix(in srgb, var(--pink) 45%, var(--border));
    border-radius: 999px;
    background: var(--surface-glass);
  }
  .section-title {
    margin: 0;
    font-size: 1.5rem;
  }
  .sub {
    margin: 0.4em 0 0.9em;
    color: var(--text-muted);
    font-size: 0.9rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 0.8em;
  }
  .inj {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: inset 4px 0 0 0 var(--pink);
    padding: 0.7em 0.8em;
  }
  .inj-top {
    display: flex;
    align-items: center;
    gap: 0.55em;
  }
  .av {
    flex: 0 0 auto;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background-size: cover;
    background-position: center;
    border: 1px solid var(--border);
  }
  .who {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }
  .pname {
    font-weight: 700;
    color: var(--text);
    font-size: 0.92rem;
  }
  .meta {
    display: flex;
    align-items: center;
    gap: 0.4em;
    margin-top: 0.1em;
  }
  .pos {
    font-family: "Roboto Mono", monospace;
    font-size: 0.56rem;
    letter-spacing: 0.06em;
    color: var(--text-muted);
    padding: 0.08em 0.3em;
    border: 1px solid var(--border);
    border-radius: 4px;
  }
  .team {
    font-size: 0.7rem;
    color: var(--cyan);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rate {
    flex: 0 0 auto;
    font-size: 0.96rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }
  .rate.t-high {
    color: var(--pink);
  }
  .rate.t-med {
    color: var(--orange);
  }
  .bar-track {
    height: 7px;
    border-radius: 999px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    overflow: hidden;
    margin: 0.55em 0 0.45em;
  }
  .bar-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--gold), var(--orange));
    transition: width 0.4s ease;
  }
  .bar-fill.t-high {
    background: linear-gradient(90deg, var(--orange), var(--pink));
  }
  .line {
    margin: 0;
    font-size: 0.78rem;
    color: var(--text-muted);
    line-height: 1.35;
  }
  .line b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .dim {
    color: var(--g999);
  }
  .footnote {
    margin: 0.7em 0 0;
    font-size: 0.6rem;
    color: var(--g999);
    text-align: right;
  }

  @media (prefers-reduced-motion: reduce) {
    .bar-fill {
      transition: none;
    }
  }
</style>
