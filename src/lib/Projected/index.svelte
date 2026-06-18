<script>
  import { dev } from "$app/environment";
  import { burst } from "$lib/utils/blitzFx";
  import ProjectionBanner from "./ProjectionBanner.svelte";
  import ProjectedHero from "./ProjectedHero.svelte";
  import ScenarioSlider from "./ScenarioSlider.svelte";
  import ScenarioMovers from "./ScenarioMovers.svelte";
  import ProjectedStandings from "./ProjectedStandings.svelte";
  import PositionalTop3 from "./PositionalTop3.svelte";
  import PlayoffBracket from "./PlayoffBracket.svelte";
  import ToiletBowl from "./ToiletBowl.svelte";
  import ScenarioNarrative from "./ScenarioNarrative.svelte";
  import TimelineAwards from "./TimelineAwards.svelte";
  import InjuryReport from "./InjuryReport.svelte";
  import SimStorylines from "./SimStorylines.svelte";
  import RegenerateButton from "./RegenerateButton.svelte";

  export let projection;

  $: meta = projection?.meta ?? {};
  $: rosters = projection?.rosters ?? [];
  $: scenarios = projection?.scenarios ?? [];
  $: signals = projection?.signals ?? {};
  $: storylines = projection?.storylines ?? [];

  // rosterId -> roster lookup for brackets/standings.
  $: rosterById = new Map(rosters.map((r) => [r.rosterId, r]));
  const teamFor = (rid) => rosterById.get(rid);

  let activeIndex = 0;
  $: activeScenario = scenarios[activeIndex] ?? scenarios[0];

  // per-team odds maps for the brackets (title % on the playoff side, poop % on the toilet side)
  $: titleOddsMap = Object.fromEntries(
    (activeScenario?.standings ?? []).map((s) => [s.rosterId, s.titleOdds]),
  );
  $: toiletOddsMap = Object.fromEntries(
    (activeScenario?.standings ?? []).map((s) => [s.rosterId, s.toiletOdds]),
  );

  function onScenarioChange() {
    // Celebrate the champion reveal on the wilder scenarios.
    if (activeIndex >= 2) burst({ y: 0.3, count: 70 });
  }
</script>

<ProjectionBanner />

<div class="projected">
  <ProjectedHero {meta} />

  {#if scenarios.length}
    <ScenarioSlider {scenarios} bind:activeIndex on:change={onScenarioChange} />

    {#if activeScenario}
      {#key activeIndex}
        <ScenarioNarrative narrative={activeScenario.narrative} />
        <ScenarioMovers
          movers={activeScenario.movers}
          variance={activeScenario.variance}
          {teamFor}
        />
        <TimelineAwards awards={activeScenario.awards} />
        <ProjectedStandings
          standings={activeScenario.standings ?? []}
          champion={activeScenario.champion}
          trials={activeScenario.trials ?? meta.trials}
          {teamFor}
          playoffTeams={meta.playoffTeams ?? 4}
        />
        <InjuryReport report={activeScenario.injuryReport ?? []} {teamFor} />
        <PlayoffBracket
          bracket={activeScenario.bracket}
          champion={activeScenario.champion}
          odds={titleOddsMap}
          {teamFor}
        />
        <ToiletBowl
          bracket={activeScenario.toiletBowl}
          odds={toiletOddsMap}
          {teamFor}
        />
      {/key}
    {/if}

    <!-- Scenario-independent: sim-driven storyline hooks + league-wide positional top 3 -->
    <SimStorylines {storylines} />
    <PositionalTop3 topByPosition={signals.topByPosition ?? {}} />
  {:else}
    <p class="empty">No projected scenarios available.</p>
  {/if}

  {#if dev}
    <RegenerateButton lastGenerated={meta.generatedAt} />
  {/if}

  <footer class="foot blitz-mono">
    Projection · Not real results · For fun. None of this counts toward
    standings, records, or trophies.
  </footer>
</div>

<style>
  .projected {
    padding-top: 0.4em;
  }
  .empty {
    text-align: center;
    color: var(--g999);
    font-style: italic;
    padding: 2em 0;
  }
  .foot {
    margin: 2.5em 0 0;
    padding: 1em 0;
    text-align: center;
    font-size: 0.62rem;
    color: var(--g999);
    border-top: 1px solid var(--border);
  }
</style>
