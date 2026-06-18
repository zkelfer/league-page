<script>
  // PER-SCENARIO injury report — these are the CONCRETE injuries that actually
  // happened in THIS drawn (Grand Finale) season. Different players surface as
  // you drag the variance dial. Each entry:
  // { id, name, position, rosterId, teamName, managerName,
  //   weeksOut (games missed THIS run), firstWeek (week it hit),
  //   missRate (0–1: prob of missing 3+ across all sims) }
  export let report = [];
  export let teamFor; // (rosterId) => roster object (for avatar fallback)

  const defaultAvatar =
    "https://sleepercdn.com/images/v2/icons/player_default.webp";

  const fmtPct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;

  // Lead with the players who lost the most time in this run.
  $: sorted = [...(report ?? [])].sort(
    (a, b) => (b.weeksOut ?? 0) - (a.weeksOut ?? 0),
  );

  // Severity of THIS run's injury (by games missed) drives the accent.
  const sevTier = (games) => {
    const n = Number(games) || 0;
    if (n >= 6) return "high";
    if (n >= 3) return "med";
    return "low";
  };
  const plural = (n) => (Number(n) === 1 ? "game" : "games");
</script>

<section class="injreport">
  <div class="head">
    <span class="kicker blitz-mono">This Timeline</span>
    <h2 class="section-title blitz-title">Injury Report</h2>
  </div>
  <p class="sub">
    The injuries that actually hit in <em>this</em> drawn season — drag the variance
    dial above and a different cast goes down.
  </p>

  {#if sorted.length}
    <div class="grid">
      {#each sorted as p (p.id ?? p.name)}
        {@const t = teamFor?.(p.rosterId)}
        {@const tier = sevTier(p.weeksOut)}
        <article class="inj t-{tier}">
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
            <span class="weeks t-{tier} blitz-mono">
              <b>{p.weeksOut ?? 0}</b>
              <span class="weeks-unit">{plural(p.weeksOut)}</span>
            </span>
          </div>
          <p class="line">
            Out <b>{p.weeksOut ?? 0} {plural(p.weeksOut)}</b>{#if p.firstWeek != null},
              hit <b>Week {p.firstWeek}</b>{/if}.
          </p>
          {#if p.missRate != null}
            <p class="context">
              ~{fmtPct(p.missRate)} to miss 3+ across all sims
            </p>
          {/if}
        </article>
      {/each}
    </div>
    <p class="footnote blitz-mono">Projected · not real injuries</p>
  {:else}
    <p class="clean">
      <span class="clean-ic" aria-hidden="true">🩹</span>
      Clean bill of health this run — nobody of note went down in this drawn season.
    </p>
  {/if}
</section>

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
    box-shadow: inset 4px 0 0 0 var(--orange);
    padding: 0.7em 0.8em;
  }
  .inj.t-high {
    box-shadow: inset 4px 0 0 0 var(--pink);
  }
  .inj.t-low {
    box-shadow: inset 4px 0 0 0 var(--gold);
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
  .weeks {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1;
    color: var(--orange);
  }
  .weeks b {
    font-size: 1.15rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .weeks-unit {
    font-size: 0.5rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-muted);
    margin-top: 0.15em;
  }
  .weeks.t-high {
    color: var(--pink);
  }
  .weeks.t-low {
    color: var(--gold);
  }
  .line {
    margin: 0.55em 0 0;
    font-size: 0.82rem;
    color: var(--text-muted);
    line-height: 1.35;
  }
  .line b {
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .context {
    margin: 0.3em 0 0;
    font-size: 0.66rem;
    color: var(--g999);
    font-family: "Roboto Mono", monospace;
    letter-spacing: 0.02em;
  }
  .footnote {
    margin: 0.7em 0 0;
    font-size: 0.6rem;
    color: var(--g999);
    text-align: right;
  }
  .clean {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5em;
    padding: 0.7em 0.9em;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--lime) 8%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--lime) 35%, var(--border));
    color: var(--text);
    font-size: 0.9rem;
    line-height: 1.4;
  }
  .clean-ic {
    font-size: 1.1rem;
    line-height: 1;
  }
</style>
