<script>
  import { HeadToHead } from "$lib/components";

  export let data;
  const { headToHeadData } = data;
</script>

<div id="main">
  <HeadToHead {headToHeadData} />
</div>

<style>
  #main {
    position: relative;
    z-index: 1;
  }
</style>
