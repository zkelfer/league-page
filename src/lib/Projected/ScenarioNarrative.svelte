<script>
  export let narrative; // { headline, standings, playoffs, toilet }
</script>

{#if narrative}
  <section class="narrative">
    {#if narrative.headline}
      <h2 class="headline blitz-display">{narrative.headline}</h2>
    {/if}
    <div class="beats">
      {#if narrative.standings}
        <div class="beat">
          <span class="beat-tag blitz-mono">Standings</span>
          <p>{narrative.standings}</p>
        </div>
      {/if}
      {#if narrative.playoffs}
        <div class="beat">
          <span class="beat-tag blitz-mono">Playoffs</span>
          <p>{narrative.playoffs}</p>
        </div>
      {/if}
      {#if narrative.toilet}
        <div class="beat">
          <span class="beat-tag blitz-mono toilet">Toilet Bowl</span>
          <p>{narrative.toilet}</p>
        </div>
      {/if}
    </div>
  </section>
{/if}

<style>
  .narrative {
    margin: 2em 0;
    padding: 1.2em 1.1em;
    border-radius: var(--radius);
    background: var(--surface-2);
    border: 1px solid var(--border);
  }
  .headline {
    margin: 0 0 0.7em;
    font-size: clamp(1.3rem, 4.5vw, 2rem);
    text-transform: uppercase;
    letter-spacing: 0.01em;
    color: var(--text);
    line-height: 1.05;
  }
  .beats {
    display: grid;
    gap: 0.8em;
  }
  .beat {
    border-left: 3px solid var(--cyan);
    padding-left: 0.8em;
  }
  .beat-tag {
    font-size: 0.62rem;
    color: var(--cyan);
    letter-spacing: 0.14em;
  }
  .beat-tag.toilet {
    color: var(--orange);
  }
  .beat p {
    margin: 0.25em 0 0;
    color: var(--text);
    line-height: 1.45;
    font-size: 0.96rem;
  }
</style>
