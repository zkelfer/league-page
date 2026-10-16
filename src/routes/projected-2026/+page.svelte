<script>
  import Projected from "#lib/Projected/index.svelte";

  export let data;
  const { projection } = data;
</script>

<svelte:head>
  <title
    >2026 Projected Season (For Fun) · {projection?.meta?.leagueName ??
      "League"}</title
  >
  <meta
    name="description"
    content="A just-for-fun, fake projection of the 2026 season. Not real results."
  />
</svelte:head>

<div id="main">
  <Projected {projection} />
</div>

<style>
  #main {
    position: relative;
    z-index: 1;
    max-width: 1100px;
    margin: 0 auto;
    padding: 0 0.75em 3em;
  }
</style>
