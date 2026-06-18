<script>
  // PER-SCENARIO awards that SWING with the variance slider.
  // scn.awards = { mvp, breakout, bust, mostShotguns } — each
  // { title, player?, team, manager, detail }.
  export let awards = {};

  // Stable display order; fall back to whatever keys exist.
  const ORDER = ["mvp", "breakout", "bust", "mostShotguns"];

  $: awardList = (() => {
    const a = awards ?? {};
    const keys = [
      ...ORDER.filter((k) => a[k]),
      ...Object.keys(a).filter((k) => !ORDER.includes(k)),
    ];
    return keys
      .filter((k) => a[k] && typeof a[k] === "object")
      .map((k) => ({ key: k, ...a[k] }));
  })();

  const icon = (key = "") => {
    const k = key.toLowerCase();
    if (k.includes("mvp")) return "🏅";
    if (k.includes("breakout")) return "🚀";
    if (k.includes("bust")) return "💥";
    if (k.includes("shotgun")) return "🍺";
    return "⭐";
  };
  const accent = (key = "") => {
    const k = key.toLowerCase();
    if (k.includes("mvp")) return "var(--gold)";
    if (k.includes("breakout")) return "var(--lime)";
    if (k.includes("bust")) return "var(--pink)";
    if (k.includes("shotgun")) return "var(--orange)";
    return "var(--purple-light)";
  };
</script>

{#if awardList.length}
  <section class="block">
    <div class="head">
      <span class="kicker blitz-mono">This Timeline</span>
      <h2 class="section-title blitz-title">Simulated Awards</h2>
    </div>
    <p class="sub">
      Hardware for <em>this</em> run of the sim — drag the variance dial above and
      watch these swing.
    </p>
    <div class="grid">
      {#each awardList as a (a.key)}
        <article class="award" style="--c:{accent(a.key)}">
          <div class="top">
            <span class="ic" aria-hidden="true">{icon(a.key)}</span>
            <span class="title">{a.title ?? a.key}</span>
          </div>
          {#if a.player || a.manager || a.team}
            <div class="who">
              {#if a.player}<span class="player">{a.player}</span>{/if}
              {#if a.team}<span class="team">{a.team}</span>{/if}
              {#if a.manager}<span class="manager">{a.manager}</span>{/if}
            </div>
          {/if}
          {#if a.detail}<p class="detail">{a.detail}</p>{/if}
        </article>
      {/each}
    </div>
    <p class="footnote blitz-mono">
      Projected · these change with every scenario
    </p>
  </section>
{/if}

<style>
  .block {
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
    color: var(--purple-light);
    padding: 0.18em 0.6em;
    border: 1px solid var(--border-hot);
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
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 0.9em;
  }
  .award {
    background: var(--surface-glass);
    border: 1px solid var(--border);
    border-top: 3px solid var(--c, var(--gold));
    border-radius: var(--radius);
    padding: 0.9em 1em;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 0.5em;
  }
  .ic {
    font-size: 1.3rem;
    line-height: 1;
  }
  .title {
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-weight: 600;
    font-size: 0.86rem;
    color: var(--c, var(--gold));
  }
  .who {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.4em;
    margin: 0.5em 0 0.3em;
  }
  .player {
    font-weight: 700;
    color: var(--text);
    font-size: 1.02rem;
  }
  .team {
    font-size: 0.78rem;
    color: var(--text-muted);
  }
  .manager {
    font-size: 0.78rem;
    color: var(--cyan);
  }
  .detail {
    margin: 0.3em 0 0;
    color: var(--text-muted);
    font-size: 0.88rem;
    line-height: 1.4;
  }
  .footnote {
    margin: 0.7em 0 0;
    font-size: 0.6rem;
    color: var(--g999);
    text-align: right;
  }
</style>
