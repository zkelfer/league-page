<script>
  import { createEventDispatcher } from "svelte";
  import { burst } from "#lib/utils/blitzFx";

  export let scenarios = [];
  export let activeIndex = 0;

  const dispatch = createEventDispatcher();

  const likelihoodColor = {
    Chalk: "var(--cyan)",
    Plausible: "var(--lime)",
    Spicy: "var(--orange)",
    Lottery: "var(--pink)",
  };

  function select(i) {
    if (i === activeIndex) return;
    activeIndex = i;
    burst({ y: 0.28, count: 50 });
    dispatch("change", { index: i });
  }

  function onRange(e) {
    select(Number(e.target.value));
  }

  $: active = scenarios[activeIndex];
</script>

<section class="scenario" aria-label="Variance scenario selector">
  <div class="head">
    <span class="blitz-mono kicker">Variance dial</span>
    <span class="hint">drag to crank up the chaos</span>
  </div>

  <!-- Themed segmented control (primary, accessible) -->
  <div class="segments" role="tablist" aria-label="Projection scenarios">
    {#each scenarios as s, i}
      <button
        class="seg"
        class:active={i === activeIndex}
        role="tab"
        aria-selected={i === activeIndex}
        on:click={() => select(i)}
      >
        <span class="seg-label">{s.label}</span>
        <span
          class="seg-like"
          style="--lk:{likelihoodColor[s.likelihood] ?? 'var(--text-muted)'}"
        >
          {s.likelihood}
        </span>
      </button>
    {/each}
  </div>

  <!-- Real range input mirrors the segmented control -->
  <input
    class="range"
    type="range"
    min="0"
    max={Math.max(0, scenarios.length - 1)}
    step="1"
    value={activeIndex}
    on:input={onRange}
    aria-label="Scenario variance from Most Likely to Madness"
  />
  <div class="range-ends blitz-mono">
    <span>Most Likely</span>
    <span>Madness</span>
  </div>

  {#if active}
    <div class="active-card">
      <div class="active-top">
        <span
          class="like-pill"
          style="--lk:{likelihoodColor[active.likelihood] ??
            'var(--text-muted)'}"
        >
          {active.likelihood}
        </span>
        <h3>{active.label}</h3>
        {#if active.tag}<span class="tag">— {active.tag}</span>{/if}
      </div>
      {#if active.blurb}
        <p class="blurb">{active.blurb}</p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .scenario {
    margin: 1.4em 0 1em;
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5em;
    margin-bottom: 0.5em;
  }
  .kicker {
    font-size: 0.7rem;
    color: var(--gold);
  }
  .hint {
    font-size: 0.72rem;
    color: var(--g999);
    font-style: italic;
  }

  .segments {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.4em;
  }
  .seg {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.15em;
    padding: 0.55em 0.4em;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--text-muted);
    cursor: pointer;
    transition: all 0.14s ease;
    font-family: inherit;
  }
  .seg:hover {
    border-color: var(--border-hot);
  }
  .seg.active {
    background: var(--surface);
    border-color: var(--gold);
    box-shadow:
      inset 0 -3px 0 0 var(--gold),
      0 2px 10px rgba(0, 0, 0, 0.18);
    color: var(--text);
  }
  .seg-label {
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-weight: 600;
    font-size: 0.86rem;
  }
  .seg-like {
    font-family: "Roboto Mono", monospace;
    font-size: 0.6rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--lk);
  }

  .range {
    width: 100%;
    margin: 1em 0 0.2em;
    accent-color: var(--gold);
  }
  .range-ends {
    display: flex;
    justify-content: space-between;
    font-size: 0.62rem;
    color: var(--g999);
  }

  .active-card {
    margin-top: 1em;
    padding: 0.9em 1em;
    border-radius: var(--radius);
    background: var(--surface-glass);
    border: 1px solid var(--border);
    border-left: 4px solid var(--gold);
  }
  .active-top {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.5em;
  }
  .active-top h3 {
    margin: 0;
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text);
  }
  .like-pill {
    padding: 0.2em 0.7em;
    border-radius: 999px;
    font-family: "Roboto Mono", monospace;
    font-size: 0.62rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #fff;
    background: var(--lk);
  }
  .tag {
    color: var(--text-muted);
    font-style: italic;
    font-size: 0.9rem;
  }
  .blurb {
    margin: 0.6em 0 0;
    color: var(--text);
    line-height: 1.45;
    font-size: 0.96rem;
  }

  @media (max-width: 560px) {
    .segments {
      grid-template-columns: repeat(2, 1fr);
    }
  }
</style>
