<script>
  import { waitForAll } from "#lib/utils/helper";
  import { getDynastyRankings } from "#lib/utils/helperFunctions/leaguePowerRankings";
  import BlitzLoading from "#lib/Blitz/BlitzLoading.svelte";
  import { burst, countUp, reveal } from "#lib/utils/blitzFx";

  export let playersData, playerValuesData;

  const fmt = (n) => (n || 0).toLocaleString("en-US");

  const POS_COLORS = {
    QB: "#ef5350",
    RB: "#42a5f5",
    WR: "#66bb6a",
    TE: "#ffa726",
  };

  // roster id of the biggest 30-day riser (real data → 🔥 sticker)
  const hottestId = (rankings) => {
    let best = null;
    for (const t of rankings)
      if (t.trend > 0 && (!best || t.trend > best.trend)) best = t;
    return best?.rosterID;
  };

  // Tier-2: one-shot burst celebrating the dynasty #1 team when it renders.
  // burst() is a no-op under prefers-reduced-motion.
  const celebrate = (node, rank) => {
    if (rank === 1) setTimeout(() => burst({ y: 0.3, count: 90 }), 350);
  };

  // Reveal effect: flash a row's real 30-day value trend when it scrolls in.
  // Green up-flash when the roster's net dynasty value is rising, red when
  // falling — the trend IS real FantasyCalc data (no fabricated movement).
  // .blitz-flash / .blitz-flash-red self-disable under reduced motion.
  const flashTrend = (trend) => (node) => {
    if (trend === 0) return;
    node.classList.add(trend > 0 ? "blitz-flash" : "blitz-flash-red");
  };
</script>

<h4>Dynasty Power Rankings</h4>
<p class="subtitle">
  Every roster ranked by total current dynasty trade value (FantasyCalc)
</p>

{#await waitForAll(playersData, playerValuesData)}
  <BlitzLoading label="Loading roster values..." rows={6} />
{:then [{ players }, { values: playerValues, stale }]}
  {#if !players || !playerValues || Object.keys(playerValues).length === 0}
    <p class="error-message">Unable to load player values for rankings.</p>
  {:else}
    {#await getDynastyRankings(playerValues, players)}
      <BlitzLoading rows={6} />
    {:then { rankings }}
      {#if !rankings.length}
        <p class="error-message">No rosters found to rank.</p>
      {:else}
        {@const maxValue = rankings[0].totalValue || 1}
        {@const hotId = hottestId(rankings)}
        {#if stale}
          <p class="stale">Showing cached values — may be up to 24h old.</p>
        {/if}

        <div class="legend">
          {#each Object.keys(POS_COLORS) as pos}
            <span class="legend-item"
              ><span class="swatch" style="background:{POS_COLORS[pos]}"
              ></span>{pos}</span
            >
          {/each}
        </div>

        <div class="wrapper">
          {#each rankings as team, i (team.rosterID)}
            <div
              class="row"
              class:top={team.rank === 1}
              use:celebrate={team.rank}
              use:reveal={{ effect: flashTrend(team.trend), delay: i * 70 }}
            >
              <div class="rank" class:rank-gold={team.rank === 1}>{team.rank}</div>
              {#if team.team?.avatar}
                <img
                  class="avatar"
                  src={team.team.avatar}
                  alt={team.team?.name}
                  loading="lazy"
                />
              {:else}
                <div class="avatar"></div>
              {/if}
              <div class="team">
                <div class="team-name">
                  {team.team?.name || "Unknown Team"}
                  {#if team.rank === 1}<span class="blitz-sticker" title="Dynasty #1">🏆</span>{/if}
                  {#if team.rosterID === hotId}<span class="blitz-sticker r" title="Hottest 30-day riser">🔥</span>{/if}
                </div>
                <div class="bar-track">
                  {#each Object.keys(POS_COLORS) as pos}
                    {#if team.positionValue[pos] > 0}
                      <div
                        class="bar-seg"
                        style="width:{(team.positionValue[pos] / maxValue) *
                          100}%; background:{POS_COLORS[pos]}"
                        title="{pos}: {fmt(team.positionValue[pos])}"
                      ></div>
                    {/if}
                  {/each}
                </div>
                <div class="assets">
                  {team.topAssets.map((a) => a.name).join(" · ")}
                </div>
              </div>
              <div class="value">
                <div class="value-total">
                  <span use:countUp={{ value: team.totalValue }}>{fmt(team.totalValue)}</span>
                </div>
                {#if team.trend > 0}
                  <div class="trend-up">▲ {fmt(team.trend)}</div>
                {:else if team.trend < 0}
                  <div class="trend-down">▼ {fmt(Math.abs(team.trend))}</div>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      {/if}
    {:catch error}
      <p class="error-message">Something went wrong: {error.message}</p>
    {/await}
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
    margin-bottom: 0.5em;
  }

  .stale {
    text-align: center;
    font-size: 0.75em;
    color: var(--gold);
    margin-bottom: 1.5em;
  }

  .wrapper {
    max-width: 900px;
    margin: 0 auto 4em;
    padding: 0 0.5em;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.75em;
    padding: 0.75em 0.5em;
    border-bottom: 1px solid var(--g200, #eee);
  }

  .row.top {
    background: linear-gradient(
      90deg,
      rgba(255, 210, 74, 0.14),
      transparent 70%
    );
    border-left: 3px solid var(--gold);
    border-radius: var(--radius-sm);
  }

  .rank.rank-gold {
    color: var(--gold);
    text-shadow: var(--glow-gold);
  }

  .rank {
    font-weight: 700;
    font-size: 1.1em;
    width: 1.8em;
    text-align: center;
    color: var(--g555);
    flex-shrink: 0;
  }

  .avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    object-fit: cover;
    flex-shrink: 0;
    background: var(--g100, #f3f3f3);
  }

  .team {
    flex: 1 1 auto;
    min-width: 0;
  }

  .team-name {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .bar-track {
    height: 8px;
    background: var(--g100, #f0f0f0);
    border-radius: 4px;
    overflow: hidden;
    display: flex;
    margin-top: 4px;
  }

  .bar-seg {
    height: 100%;
  }

  .assets {
    font-size: 0.78em;
    color: var(--g666);
    margin-top: 3px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .value {
    text-align: right;
    flex-shrink: 0;
    min-width: 5.5em;
  }

  .value-total {
    font-weight: 700;
    font-size: 1.05em;
  }

  .trend-up {
    color: var(--lime);
    font-size: 0.78em;
  }

  .trend-down {
    color: var(--pink);
    font-size: 0.78em;
  }

  .legend {
    display: flex;
    justify-content: center;
    gap: 1em;
    flex-wrap: wrap;
    font-size: 0.78em;
    color: var(--g666);
    margin-bottom: 1.5em;
  }

  .legend-item {
    display: flex;
    align-items: center;
    gap: 0.35em;
  }

  .swatch {
    width: 12px;
    height: 12px;
    border-radius: 2px;
    display: inline-block;
  }

  .error-message {
    text-align: center;
    color: var(--text-muted);
    padding: 2em;
  }

  @media (max-width: 500px) {
    .assets {
      display: none;
    }
    .value {
      min-width: 4.5em;
      font-size: 0.9em;
    }
  }
</style>
