<script>
  export let awards = {};

  // awards is an object whose keys may vary. Render whatever award objects exist;
  // each has at least { title, detail } plus optional player/manager/team.
  $: awardList = Object.entries(awards ?? {})
    .filter(([, v]) => v && typeof v === "object")
    .map(([key, v]) => ({ key, ...v }));

  const icon = (key = "") => {
    const k = key.toLowerCase();
    if (k.includes("mvp")) return "🏅";
    if (k.includes("breakout")) return "🚀";
    if (k.includes("bust")) return "💥";
    if (k.includes("value")) return "💰";
    if (k.includes("fragile")) return "🩹";
    if (k.includes("bye")) return "🛌";
    if (k.includes("deep")) return "🌊";
    if (k.includes("pony") || k.includes("position")) return "🐴";
    return "⭐";
  };
</script>

{#if awardList.length}
  <section class="block">
    <h2 class="section-title blitz-title">Season Superlatives</h2>
    <p class="sub">
      Roster-build superlatives — independent of the timeline. These read how
      each roster is <em>constructed</em> and don't change with the variance dial.
    </p>
    <div class="grid">
      {#each awardList as a (a.key)}
        <article class="award">
          <div class="top">
            <span class="ic" aria-hidden="true">{icon(a.key)}</span>
            <span class="title">{a.title ?? a.key}</span>
          </div>
          {#if a.player || a.manager || a.team}
            <div class="who">
              {#if a.player}<span class="player">{a.player}</span>{/if}
              {#if a.manager}<span class="manager">{a.manager}</span>{/if}
              {#if a.team}<span class="team">{a.team}</span>{/if}
            </div>
          {/if}
          {#if a.detail}<p class="detail">{a.detail}</p>{/if}
        </article>
      {/each}
    </div>
  </section>
{/if}

<style>
  .block {
    margin: 2em 0;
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
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 0.9em;
  }
  .award {
    background: var(--surface-glass);
    border: 1px solid var(--border);
    border-top: 3px solid var(--gold);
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
    color: var(--gold);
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
  .manager {
    font-size: 0.78rem;
    color: var(--cyan);
  }
  .team {
    font-size: 0.78rem;
    color: var(--text-muted);
  }
  .detail {
    margin: 0.3em 0 0;
    color: var(--text-muted);
    font-size: 0.88rem;
    line-height: 1.4;
  }
</style>
