<script>
  export let meta;

  const fmtDate = (iso) => {
    if (!iso) return "recently";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "recently";
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };
</script>

<header class="hero">
  <div class="chip blitz-mono">For Fun · Experimental</div>
  <h1 class="blitz-display">
    <span class="season">2026</span> Projected Season
  </h1>
  <p class="league">{meta?.leagueName ?? "The League"}</p>

  <p class="disclaimer">
    A just-for-laughs projection spun up from aggregate dynasty rankings — none
    of this has happened, and probably none of it will.
  </p>

  <p class="generated blitz-mono">
    Projection generated {fmtDate(meta?.generatedAt)}
    {#if meta?.rankingSource}· source: {meta.rankingSource}{/if}
  </p>

  {#if meta}
    <ul class="facts">
      <li><b>{meta.regularSeasonLength}</b> game regular season</li>
      <li><b>{meta.playoffTeams}</b> playoff teams</li>
      <li><b>{meta.scenarioCount}</b> what-if scenarios</li>
      {#if meta.accountsForByes}<li>accounts for bye weeks</li>{/if}
    </ul>
  {/if}
</header>

<style>
  .hero {
    text-align: center;
    padding: 1.6em 0.75em 1.2em;
  }
  .chip {
    display: inline-block;
    padding: 0.25em 0.8em;
    border: 1px solid var(--border-hot);
    border-radius: 999px;
    color: var(--purple-light);
    font-size: 0.66rem;
    background: var(--surface-glass);
    margin-bottom: 0.7em;
  }
  h1 {
    margin: 0.1em 0;
    font-size: clamp(2.1rem, 7vw, 3.6rem);
    text-transform: uppercase;
    letter-spacing: 0.01em;
    color: var(--text);
    line-height: 1;
  }
  .season {
    color: var(--gold);
    text-shadow: var(--glow-gold);
  }
  .league {
    margin: 0.3em 0 0.6em;
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--cyan);
    font-weight: 600;
    font-size: 1.05rem;
  }
  .disclaimer {
    max-width: 640px;
    margin: 0.4em auto 0.6em;
    color: var(--text-muted);
    font-size: 0.95rem;
    line-height: 1.4;
  }
  .generated {
    font-size: 0.68rem;
    color: var(--g999);
    margin: 0.3em 0 0.9em;
  }
  .facts {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5em 0.75em;
    margin: 0;
    padding: 0;
  }
  .facts li {
    padding: 0.3em 0.7em;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-size: 0.8rem;
    color: var(--text-muted);
  }
  .facts b {
    color: var(--text);
  }
</style>
