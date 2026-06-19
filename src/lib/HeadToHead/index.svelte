<script>
  import LinearProgress from "@smui/linear-progress";
  import BlitzLoading from "$lib/Blitz/BlitzLoading.svelte";
  import { goto } from "$app/navigation";
  import { reveal } from "$lib/utils/blitzFx";

  export let headToHeadData;

  // record for row manager (a) vs column manager (b)
  const cell = (matrix, a, b) => matrix?.[a]?.[b] || null;

  // background color scaled by win pct (green > .500, red < .500)
  const cellColor = (rec) => {
    if (!rec || rec.games === 0) return "transparent";
    const pct = (rec.wins + rec.ties * 0.5) / rec.games;
    const intensity = Math.min(Math.abs(pct - 0.5) * 2, 1) * 0.55;
    if (pct > 0.5) return `rgba(46, 125, 50, ${intensity})`;
    if (pct < 0.5) return `rgba(198, 40, 40, ${intensity})`;
    return "rgba(150,150,150,0.15)";
  };

  const recordStr = (rec) => {
    if (!rec || rec.games === 0) return "—";
    return rec.ties
      ? `${rec.wins}-${rec.losses}-${rec.ties}`
      : `${rec.wins}-${rec.losses}`;
  };

  // overall all-time record for a manager across every opponent
  const overall = (matrix, a) => {
    const tot = { wins: 0, losses: 0, ties: 0, games: 0 };
    const row = matrix?.[a];
    if (!row) return tot;
    for (const b in row) {
      tot.wins += row[b].wins;
      tot.losses += row[b].losses;
      tot.ties += row[b].ties;
      tot.games += row[b].games;
    }
    return tot;
  };

  const tooltip = (rec, rowName, colName) => {
    if (!rec || rec.games === 0)
      return `${rowName} has never played ${colName}`;
    let t = `${rowName} vs ${colName}: ${recordStr(rec)} (${rec.pf.toFixed(1)} - ${rec.pa.toFixed(1)} pts)`;
    if (rec.biggest)
      t += ` · biggest win ${rec.biggest.margin} (${rec.biggest.year} wk ${rec.biggest.week})`;
    return t;
  };

  const openRivalry = (a, b) => {
    if (a === b) return;
    goto(`/rivalry?player_one=${a}&player_two=${b}`);
  };
</script>

<!-- H2H matrix stays CALM: Tier-1 reveal only — no clash, glint, shake or burst. -->
<h4 use:reveal>All-Time Head-to-Head</h4>
<p class="subtitle">
  Every manager's regular-season record against every other manager
</p>

{#await headToHeadData}
  <BlitzLoading label="Crunching every matchup in league history..." />
{:then { managers, matrix }}
  {#if !managers || !managers.length}
    <p class="error-message">No head-to-head data available yet.</p>
  {:else}
    <p class="hint">
      Read across a row: that manager's record vs each opponent. Click a cell
      for the full rivalry.
    </p>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th class="corner">vs →</th>
            {#each managers as col}
              <th class="col-head" title={col.name}>
                {#if col.avatar}<img
                    src={col.avatar}
                    alt={col.name}
                    loading="lazy"
                  />{/if}
                <span class="nm">{col.name}</span>
              </th>
            {/each}
            <th class="overall">All-Time</th>
          </tr>
        </thead>
        <tbody>
          {#each managers as row}
            {@const tot = overall(matrix, row.managerID)}
            <tr>
              <td class="row-head" title={row.name}>
                {#if row.avatar}<img
                    src={row.avatar}
                    alt={row.name}
                    loading="lazy"
                  />{/if}
                <span class="nm">{row.name}</span>
              </td>
              {#each managers as col}
                {#if row.managerID === col.managerID}
                  <td class="diag">—</td>
                {:else}
                  {@const rec = cell(matrix, row.managerID, col.managerID)}
                  <td
                    class="cell"
                    style="background:{cellColor(rec)}"
                    title={tooltip(rec, row.name, col.name)}
                    on:click={() => openRivalry(row.managerID, col.managerID)}
                  >
                    {recordStr(rec)}
                  </td>
                {/if}
              {/each}
              <td class="overall"
                >{tot.ties
                  ? `${tot.wins}-${tot.losses}-${tot.ties}`
                  : `${tot.wins}-${tot.losses}`}</td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
{:catch error}
  <p class="error-message">Something went wrong: {error.message}</p>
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
    margin-bottom: 0.5em;
  }

  .subtitle {
    text-align: center;
    color: var(--g666);
    font-size: 0.9em;
    margin-bottom: 1.5em;
  }

  .scroll {
    overflow-x: auto;
    max-width: 100%;
    margin: 0 auto 4em;
    -webkit-overflow-scrolling: touch;
  }

  table {
    border-collapse: collapse;
    margin: 0 auto;
    font-size: 0.85em;
  }

  th,
  td {
    border: 1px solid var(--g200, #e6e6e6);
    text-align: center;
    padding: 4px;
    white-space: nowrap;
  }

  .corner {
    position: sticky;
    left: 0;
    background: var(--g50, #fafafa);
    z-index: 3;
  }

  th.col-head img,
  .row-head img {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    vertical-align: middle;
    object-fit: cover;
  }

  th.col-head {
    min-width: 46px;
    font-weight: 600;
  }

  th.col-head .nm {
    display: block;
    font-size: 0.7em;
    max-width: 70px;
    overflow: hidden;
    text-overflow: ellipsis;
    margin: 2px auto 0;
  }

  .row-head {
    position: sticky;
    left: 0;
    background: var(--g50, #fafafa);
    text-align: left;
    font-weight: 600;
    z-index: 2;
    max-width: 150px;
  }

  .row-head .nm {
    display: inline-block;
    vertical-align: middle;
    margin-left: 6px;
    max-width: 100px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  td.cell {
    cursor: pointer;
    font-weight: 600;
    min-width: 46px;
  }

  td.cell:hover {
    outline: 2px solid var(--g555, #888);
    outline-offset: -2px;
  }

  td.diag {
    background: var(--g100, #ededed);
    color: var(--g300, #bbb);
  }

  .overall {
    font-weight: 700;
    background: var(--g50, #fafafa);
  }

  .hint {
    text-align: center;
    font-size: 0.75em;
    color: var(--g666);
    margin-bottom: 1em;
  }

  .error-message {
    text-align: center;
    color: var(--text-muted);
    padding: 2em;
  }
</style>
