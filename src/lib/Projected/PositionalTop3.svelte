<script>
  export let topByPosition = {}; // { QB,RB,WR,TE: [{rank,name,team,value,trend,rosterId,managerName,teamName}] }

  // Fixed display order; each column is tinted by its position token.
  const POSITIONS = ["QB", "RB", "WR", "TE"];

  const fmtValue = (v) =>
    (v ?? 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

  // Trend arrow + sign. Zero / missing reads flat.
  const trendOf = (t) => {
    const n = Number(t) || 0;
    if (n > 0) return { dir: "up", glyph: "▲", text: `+${fmtValue(n)}` };
    if (n < 0) return { dir: "down", glyph: "▼", text: fmtValue(n) };
    return { dir: "flat", glyph: "–", text: "0" };
  };
</script>

<section class="postop">
  <h2 class="section-title blitz-title">Projected Positional Rankings</h2>
  <p class="sub">
    The league-wide top 3 at each spot — who's <em>projected</em> to own the position
    in 2026.
  </p>

  <div class="cols">
    {#each POSITIONS as pos}
      {@const list = topByPosition?.[pos] ?? []}
      <article class="col" style="--pos:var(--{pos})">
        <header class="col-head">
          <span class="pos-tag blitz-display">{pos}</span>
          <span class="pos-sub blitz-mono">Top 3</span>
        </header>

        {#if list.length}
          <ol class="players">
            {#each list as p (p.id ?? p.name)}
              {@const tr = trendOf(p.trend)}
              <li class="player">
                <span class="prk">{p.rank}</span>
                <div class="pmain">
                  <div class="pname-row">
                    <span class="pname">{p.name}</span>
                    {#if p.team}<span class="pteam">{p.team}</span>{/if}
                  </div>
                  <div class="pmeta">
                    <span class="pval blitz-mono">{fmtValue(p.value)}</span>
                    <span class="ptrend t-{tr.dir}" title="value trend">
                      <span class="glyph" aria-hidden="true">{tr.glyph}</span>
                      {tr.text}
                    </span>
                  </div>
                  <div class="powner">
                    <span class="otitle"
                      >{p.teamName ?? `Roster ${p.rosterId}`}</span
                    >
                    {#if p.managerName}<span class="oman">{p.managerName}</span
                      >{/if}
                  </div>
                </div>
              </li>
            {/each}
          </ol>
        {:else}
          <p class="empty blitz-mono">No data</p>
        {/if}
      </article>
    {/each}
  </div>
  <p class="footnote blitz-mono">Projected · not real rankings</p>
</section>

<style>
  .postop {
    margin: 2.4em 0;
  }
  .section-title {
    margin: 0 0 0.15em;
    font-size: 1.5rem;
  }
  .sub {
    margin: 0 0 0.9em;
    color: var(--text-muted);
    font-size: 0.9rem;
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.9em;
  }
  .col {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    /* inset left-stripe card pattern, tinted per position */
    box-shadow: inset 4px 0 0 0 var(--pos);
    overflow: hidden;
  }
  .col-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.4em;
    padding: 0.6em 0.8em 0.5em;
    border-bottom: 1px solid var(--border);
    background: color-mix(in srgb, var(--pos) 10%, var(--surface));
  }
  .pos-tag {
    font-size: 1.45rem;
    line-height: 1;
    letter-spacing: 0.02em;
    color: var(--pos);
  }
  .pos-sub {
    font-size: 0.58rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .players {
    list-style: none;
    margin: 0;
    padding: 0.3em 0.55em 0.55em;
    display: grid;
    gap: 0.35em;
  }
  .player {
    display: flex;
    gap: 0.55em;
    padding: 0.5em 0.4em;
    border-radius: var(--radius-sm);
  }
  .player + .player {
    border-top: 1px solid var(--border);
  }
  .prk {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.55em;
    height: 1.55em;
    border-radius: 50%;
    font-weight: 700;
    font-size: 0.78rem;
    color: var(--pos);
    background: color-mix(in srgb, var(--pos) 16%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--pos) 40%, var(--border));
  }
  .pmain {
    min-width: 0;
    flex: 1 1 auto;
  }
  .pname-row {
    display: flex;
    align-items: baseline;
    gap: 0.4em;
  }
  .pname {
    font-weight: 600;
    color: var(--text);
    font-size: 0.9rem;
    line-height: 1.15;
  }
  .pteam {
    font-family: "Roboto Mono", monospace;
    font-size: 0.58rem;
    letter-spacing: 0.08em;
    color: var(--text-muted);
    padding: 0.1em 0.35em;
    border: 1px solid var(--border);
    border-radius: 4px;
    white-space: nowrap;
  }
  .pmeta {
    display: flex;
    align-items: center;
    gap: 0.6em;
    margin: 0.2em 0 0.15em;
  }
  .pval {
    font-size: 0.74rem;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .ptrend {
    display: inline-flex;
    align-items: center;
    gap: 0.18em;
    font-family: "Roboto Mono", monospace;
    font-size: 0.66rem;
    font-variant-numeric: tabular-nums;
  }
  .ptrend .glyph {
    font-size: 0.6rem;
  }
  .t-up {
    color: var(--lime);
  }
  .t-down {
    color: var(--pink);
  }
  .t-flat {
    color: var(--g999);
  }
  .powner {
    display: flex;
    flex-direction: column;
    line-height: 1.1;
  }
  .otitle {
    font-size: 0.7rem;
    color: var(--cyan);
    font-weight: 600;
  }
  .oman {
    font-size: 0.62rem;
    color: var(--g999);
  }
  .empty {
    padding: 1em 0.8em;
    color: var(--g999);
    font-size: 0.7rem;
    text-align: center;
  }
  .footnote {
    margin: 0.6em 0 0;
    font-size: 0.6rem;
    color: var(--g999);
    text-align: right;
  }

  @media (max-width: 760px) {
    .cols {
      grid-template-columns: repeat(2, 1fr);
    }
  }
  @media (max-width: 420px) {
    .cols {
      grid-template-columns: 1fr;
    }
  }
</style>
