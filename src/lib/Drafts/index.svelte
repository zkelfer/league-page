<script>
  import { waitForAll } from "$lib/utils/helper";
  import LinearProgress from "@smui/linear-progress";
  import Button, { Label } from "@smui/button";
  import Draft from "./Draft.svelte";
  import GradedDraft from "./GradedDraft.svelte";
  import DraftGradeLeaderboard from "./DraftGradeLeaderboard.svelte";
  import DraftMethodology from "./DraftMethodology.svelte";
  import {
    analyzeAllDrafts,
    getDraftName,
  } from "$lib/utils/helperFunctions/draftAnalysis";

  export let upcomingDraftData,
    previousDraftsData,
    leagueTeamManagersData,
    playersData,
    playerValuesData;

  let showGrades = false;
  let showMethodology = false;

  function toggleGrades() {
    showGrades = !showGrades;
  }

  function toggleMethodology() {
    showMethodology = !showMethodology;
  }
</script>

{#await waitForAll(upcomingDraftData, leagueTeamManagersData, playersData)}
  <div class="loading">
    <p>Retrieving upcoming draft...</p>
    <br />
    <LinearProgress indeterminate />
  </div>
{:then [upcomingDraft, leagueTeamManagers, { players }]}
  <h4>Upcoming {upcomingDraft.year} Draft</h4>
  <Draft
    draftData={upcomingDraft}
    {leagueTeamManagers}
    year={upcomingDraft.year}
    {players}
  />
{:catch error}
  <!-- promise was rejected -->
  <p>Something went wrong: {error.message}</p>
{/await}

<!--
	The draft LIST only needs Sleeper data (drafts, players, managers). The
	optional "Draft Grades" view is the only thing that needs FantasyCalc
	values, so playerValuesData is awaited lazily inside that branch — a slow
	or blocked FantasyCalc can no longer hang the entire draft history.
-->
{#await waitForAll(previousDraftsData, leagueTeamManagersData, playersData)}
  <hr />
  <h4>Previous Drafts</h4>
  <div class="loading">
    <p>Retrieving previous drafts...</p>
    <br />
    <LinearProgress indeterminate />
  </div>
{:then [previousDrafts, leagueTeamManagers, { players }]}
  <!-- Don't display anything unless there are previous drafts -->
  {#if previousDrafts.length}
    <hr class="section-divider" />
    <h4>Previous Drafts</h4>

    <div class="toggle-container">
      <Button
        class="grade-toggle {showGrades ? 'active' : ''}"
        variant="outlined"
        onclick={toggleGrades}
      >
        <Label>{showGrades ? "Standard View" : "Draft Grades"}</Label>
      </Button>
    </div>

    {#if showGrades}
      {#await playerValuesData}
        <div class="loading">
          <p>Loading draft grades...</p>
          <br />
          <LinearProgress indeterminate />
        </div>
      {:then { values: playerValues }}
        {#if playerValues && Object.keys(playerValues).length > 0}
          {@const { analyzedDrafts, managerStats } = analyzeAllDrafts(
            previousDrafts,
            playerValues,
            players,
            leagueTeamManagers,
            [2021],
          )}

          <div class="methodology-toggle">
            <Button variant="text" onclick={toggleMethodology}>
              <Label
                >{showMethodology ? "Hide" : "Show"} Grading Methodology</Label
              >
            </Button>
          </div>

          {#if showMethodology}
            <DraftMethodology />
          {/if}

          <DraftGradeLeaderboard {managerStats} {leagueTeamManagers} />

          {#each analyzedDrafts as analyzedDraft}
            <GradedDraft {analyzedDraft} {leagueTeamManagers} />
          {/each}
        {:else}
          <p style="text-align: center; color: var(--text-muted);">
            Unable to load player values for grading.
          </p>
          {#each previousDrafts as previousDraft}
            <h6>{getDraftName(previousDraft.year)}</h6>
            <Draft
              draftData={previousDraft}
              previous={true}
              {leagueTeamManagers}
              year={previousDraft.year}
              {players}
            />
          {/each}
        {/if}
      {:catch}
        <p style="text-align: center; color: var(--text-muted);">
          Unable to load player values for grading.
        </p>
        {#each previousDrafts as previousDraft}
          <h6>{getDraftName(previousDraft.year)}</h6>
          <Draft
            draftData={previousDraft}
            previous={true}
            {leagueTeamManagers}
            year={previousDraft.year}
            {players}
          />
        {/each}
      {/await}
    {:else}
      {#each previousDrafts as previousDraft}
        <h6>{getDraftName(previousDraft.year)}</h6>
        <Draft
          draftData={previousDraft}
          previous={true}
          {leagueTeamManagers}
          year={previousDraft.year}
          {players}
        />
      {/each}
    {/if}
  {/if}
{:catch error}
  <!-- promise was rejected -->
  <p>Something went wrong: {error.message}</p>
{/await}

<style>
  .loading {
    display: block;
    width: 85%;
    max-width: 500px;
    margin: 80px auto;
  }

  h4 {
    text-align: center;
  }

  h6 {
    text-align: center;
  }

  .toggle-container {
    display: flex;
    justify-content: center;
    margin: 1em 0;
  }

  :global(.grade-toggle) {
    min-width: 160px;
  }

  :global(.grade-toggle.active) {
    background-color: var(--RB) !important;
    color: white !important;
  }

  .section-divider {
    margin: 2em 0;
  }

  .methodology-toggle {
    display: flex;
    justify-content: center;
    margin: 0.5em 0;
  }
</style>
