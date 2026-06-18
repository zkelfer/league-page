<script>
  import { DynastyRankings } from "$lib/components";

  export let data;
  const { playersData, playerValuesData } = data;
</script>

<div id="main">
  <DynastyRankings {playersData} {playerValuesData} />
</div>

<style>
  #main {
    position: relative;
    z-index: 1;
  }
</style>
