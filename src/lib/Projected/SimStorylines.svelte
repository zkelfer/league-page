<script>
  // Short, number-backed storyline hooks pulled from the Monte Carlo.
  export let storylines = []; // [{ key, label, team, manager, player, value, detail }]

  const accent = {
    favorite: "var(--gold)",
    bubble: "var(--cyan)",
    poop: "var(--orange)",
    chaos: "var(--pink)",
    injury: "var(--pink)",
    volatile: "var(--purple-light, var(--cyan))",
  };
</script>

{#if storylines.length}
  <section class="block">
    <h2 class="section-title blitz-title">Storylines to Watch</h2>
    <p class="sub">
      The big takes, straight from the simulation — every number is a real sim
      rate.
    </p>
    <div class="grid">
      {#each storylines as s (s.key)}
        <div
          class="card"
          style="--accent:{accent[s.key] ?? 'var(--cyan)'}"
        >
          <div class="label blitz-mono">{s.label}</div>
          <div class="value blitz-mono">{s.value}</div>
          <div class="team">
            {s.player ? `${s.player} · ` : ""}{s.team}
            {#if s.manager}<span class="mgr">{s.manager}</span>{/if}
          </div>
          <p class="detail">{s.detail}</p>
        </div>
      {/each}
    </div>
    <p class="foot blitz-mono">PROJECTED · NOT REAL RESULTS</p>
  </section>
{/if}

<style>
  .block {
    margin: 2em 0;
  }
  .section-title {
    margin: 0 0 0.15em;
    font-size: 1.5rem;
    color: var(--cyan);
  }
  .sub {
    margin: 0 0 0.9em;
    color: var(--text-muted);
    font-size: 0.9rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 0.8em;
  }
  .card {
    position: relative;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    padding: 0.7em 0.85em 0.8em;
    box-shadow: inset 4px 0 0 0 var(--accent);
  }
  .label {
    font-size: 0.6rem;
    letter-spacing: 0.12em;
    color: var(--accent);
    text-transform: uppercase;
  }
  .value {
    font-size: 1.7rem;
    font-weight: 800;
    line-height: 1.1;
    color: var(--text);
    margin: 0.05em 0 0.1em;
  }
  .team {
    font-size: 0.84rem;
    font-weight: 700;
    color: var(--text);
  }
  .mgr {
    font-weight: 400;
    color: var(--g999);
    font-size: 0.78rem;
    margin-left: 0.3em;
  }
  .detail {
    margin: 0.4em 0 0;
    font-size: 0.82rem;
    line-height: 1.35;
    color: var(--text-muted);
  }
  .foot {
    margin: 0.8em 0 0;
    text-align: right;
    font-size: 0.56rem;
    letter-spacing: 0.12em;
    color: var(--g999);
  }
</style>
