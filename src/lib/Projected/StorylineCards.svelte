<script>
  export let storylines = [];

  // Tint each card's accent by storyline type so the board reads at a glance.
  const typeColor = (type = "") => {
    const t = type.toLowerCase();
    if (t.includes("favorite")) return "var(--gold)";
    if (t.includes("sleeper")) return "var(--lime)";
    if (t.includes("trouble") || t.includes("weakness")) return "var(--pink)";
    if (t.includes("strength")) return "var(--cyan)";
    if (t.includes("rivalry")) return "var(--orange)";
    return "var(--purple-light)";
  };
</script>

{#if storylines?.length}
  <section class="block">
    <h2 class="section-title blitz-title">Projected Storylines</h2>
    <p class="sub">
      Narratives we're <em>projecting</em> — should they actually unfold.
    </p>
    <div class="grid">
      {#each storylines as s (s.key)}
        <article class="card" style="--accent:{typeColor(s.type)}">
          {#if s.type}<span class="chip blitz-mono">{s.type}</span>{/if}
          <h3>{s.title}</h3>
          {#if s.body}<p>{s.body}</p>{/if}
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
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 0.9em;
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 0.9em 1em;
    box-shadow: inset 4px 0 0 0 var(--accent);
    transition: border-color 0.14s ease;
  }
  .card:hover {
    border-color: var(--border-hot);
  }
  .chip {
    display: inline-block;
    font-size: 0.6rem;
    letter-spacing: 0.12em;
    color: #fff;
    background: var(--accent);
    padding: 0.18em 0.6em;
    border-radius: 999px;
    margin-bottom: 0.5em;
  }
  h3 {
    margin: 0 0 0.35em;
    font-family: "Oswald", sans-serif;
    font-weight: 600;
    font-size: 1.02rem;
    color: var(--text);
    line-height: 1.2;
  }
  p {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.9rem;
    line-height: 1.4;
  }
</style>
