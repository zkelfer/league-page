<script>
  export let movers; // { risers:[{rosterId,delta,reason}], fallers:[...] }
  export let variance; // { weeklyVariance (~1.0–1.7), injuryLuck (~0.55–1.7) }
  export let teamFor; // (rosterId) => roster object

  const nameFor = (rid) => {
    const t = teamFor?.(rid);
    return t?.teamName ?? `Roster ${rid}`;
  };

  // Multiplier (≈1.0 baseline) → coarse High / Moderate / Low label.
  // The sim cranks weeklyVariance and injuryLuck above 1.0 as chaos rises.
  const tier = (v) => {
    const n = Number(v) || 0;
    if (n >= 1.4) return "high";
    if (n >= 1.15) return "med";
    if (n > 0) return "low";
    return "none";
  };
  const tierWord = { high: "high", med: "moderate", low: "low", none: "—" };

  $: risers = movers?.risers ?? [];
  $: fallers = movers?.fallers ?? [];
  $: hasMovers = risers.length || fallers.length;

  // Variance read-out items (only render the ones present). No raw multipliers —
  // just a High/Moderate/Low tier so the dial feels like a vibe, not a stat.
  $: dials = variance
    ? [
        {
          key: "weeklyVariance",
          label: "week-to-week swing",
          v: variance.weeklyVariance,
        },
        { key: "injuryLuck", label: "injury rate", v: variance.injuryLuck },
      ]
    : [];

  const fmtDelta = (d) => (d > 0 ? `+${d}` : `${d}`);
</script>

{#if hasMovers || dials.length}
  <section class="movers">
    <div class="head">
      <span class="kicker blitz-mono">Vs. the chalk</span>
      {#if dials.length}
        <div class="dials">
          {#each dials as dial}
            <span class="dial t-{tier(dial.v)}">
              {dial.label}: <b>{tierWord[tier(dial.v)]}</b>
            </span>
          {/each}
        </div>
      {/if}
    </div>

    {#if hasMovers}
      <div class="strip">
        {#if risers.length}
          <div class="lane risers">
            {#each risers as m (m.rosterId)}
              <div class="mv up">
                <span class="glyph" aria-hidden="true">▲</span>
                <span class="mv-body">
                  <span class="mv-top">
                    <span class="mv-team">{nameFor(m.rosterId)}</span>
                    <span class="mv-delta">{fmtDelta(m.delta)}</span>
                  </span>
                  {#if m.reason}<span class="mv-reason">{m.reason}</span>{/if}
                </span>
              </div>
            {/each}
          </div>
        {/if}
        {#if fallers.length}
          <div class="lane fallers">
            {#each fallers as m (m.rosterId)}
              <div class="mv down">
                <span class="glyph" aria-hidden="true">▼</span>
                <span class="mv-body">
                  <span class="mv-top">
                    <span class="mv-team">{nameFor(m.rosterId)}</span>
                    <span class="mv-delta">{fmtDelta(m.delta)}</span>
                  </span>
                  {#if m.reason}<span class="mv-reason">{m.reason}</span>{/if}
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {:else}
      <p class="chalk-note blitz-mono">
        No shake-ups in this run — the chalk holds.
      </p>
    {/if}
  </section>
{/if}

<style>
  .movers {
    margin: 0.9em 0 0.4em;
    padding: 0.8em 0.9em;
    border-radius: var(--radius);
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-left: 4px solid var(--purple-light);
  }
  .head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5em 0.8em;
    margin-bottom: 0.6em;
  }
  .kicker {
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--purple-light);
  }
  .dials {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35em;
  }
  .dial {
    font-family: "Roboto Mono", monospace;
    font-size: 0.6rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    padding: 0.18em 0.5em;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-muted);
  }
  .dial b {
    color: var(--text);
  }
  .dial.t-high {
    border-color: color-mix(in srgb, var(--orange) 55%, var(--border));
    color: var(--orange);
  }
  .dial.t-high b {
    color: var(--orange);
  }
  .dial.t-med {
    border-color: color-mix(in srgb, var(--gold) 50%, var(--border));
  }
  .dial.t-none {
    opacity: 0.7;
  }

  .strip {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6em;
  }
  .lane {
    display: grid;
    gap: 0.4em;
    align-content: start;
  }
  .mv {
    display: flex;
    gap: 0.5em;
    padding: 0.45em 0.6em;
    border-radius: var(--radius-sm);
    background: var(--surface);
    border: 1px solid var(--border);
  }
  .mv.up {
    box-shadow: inset 3px 0 0 0 var(--lime);
  }
  .mv.down {
    box-shadow: inset 3px 0 0 0 var(--pink);
  }
  .glyph {
    flex: 0 0 auto;
    font-size: 0.72rem;
    line-height: 1.5;
  }
  .mv.up .glyph {
    color: var(--lime);
  }
  .mv.down .glyph {
    color: var(--pink);
  }
  .mv-body {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .mv-top {
    display: flex;
    align-items: baseline;
    gap: 0.4em;
  }
  .mv-team {
    font-weight: 600;
    color: var(--text);
    font-size: 0.84rem;
    line-height: 1.2;
  }
  .mv-delta {
    font-family: "Roboto Mono", monospace;
    font-size: 0.68rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .mv.up .mv-delta {
    color: var(--lime);
  }
  .mv.down .mv-delta {
    color: var(--pink);
  }
  .mv-reason {
    color: var(--text-muted);
    font-size: 0.74rem;
    line-height: 1.3;
    margin-top: 0.1em;
  }
  .chalk-note {
    margin: 0;
    font-size: 0.66rem;
    color: var(--g999);
    font-style: italic;
  }

  @media (max-width: 560px) {
    .strip {
      grid-template-columns: 1fr;
    }
  }
</style>
