<script>
  export let standings = [];
  export let teamFor; // (rosterId) => roster object
  export let playoffTeams = 4;

  const defaultAvatar =
    "https://sleepercdn.com/images/v2/icons/player_default.webp";

  // Strength bar is scaled to the strongest team IN THIS scenario.
  $: maxStrength = Math.max(
    1,
    ...standings.map((s) => s.scenarioStrength ?? 0),
  );
</script>

<section class="standings">
  <h2 class="section-title blitz-title">Projected Standings</h2>
  <p class="sub">
    Where the dice <em>might</em> land — top {playoffTeams} would make the playoff
    bracket.
  </p>

  <div class="scroll">
    <table>
      <thead>
        <tr>
          <th class="c-rank">#</th>
          <th class="c-team">Team</th>
          <th class="c-rec">Proj. W-L</th>
          <th class="c-pf">Proj. PF</th>
          <th class="c-bar">Projected Strength</th>
        </tr>
      </thead>
      <tbody>
        {#each standings as s (s.rosterId)}
          {@const t = teamFor(s.rosterId)}
          {@const pct = Math.round(
            ((s.scenarioStrength ?? 0) / maxStrength) * 100,
          )}
          <tr class:in-playoffs={s.rank <= playoffTeams}>
            <td class="c-rank">
              <span class="rank-badge" class:playoff={s.rank <= playoffTeams}
                >{s.rank}</span
              >
            </td>
            <td class="c-team">
              <div class="team-cell">
                <span
                  class="avatar"
                  style="background-image:url('{t?.avatar ??
                    defaultAvatar}'), url('{defaultAvatar}')"
                ></span>
                <span class="names">
                  <span class="tname"
                    >{t?.teamName ?? `Roster ${s.rosterId}`}</span
                  >
                  <span class="mname">{t?.managerName ?? ""}</span>
                </span>
              </div>
            </td>
            <td class="c-rec">
              <b>{s.projectedWins}</b><span class="dash">-</span
              >{s.projectedLosses}
            </td>
            <td class="c-pf"
              >{(s.projectedPF ?? 0).toLocaleString("en-US", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}</td
            >
            <td class="c-bar">
              <div class="bar-track">
                <div class="bar-fill" style="width:{pct}%"></div>
              </div>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="footnote blitz-mono">Projected · not real standings</p>
</section>

<style>
  .standings {
    margin: 2em 0;
  }
  .section-title {
    margin: 0 0 0.15em;
    font-size: 1.5rem;
  }
  .sub {
    margin: 0 0 0.9em;
    color: var(--text-muted);
    font-size: 0.9rem;
  }
  .scroll {
    overflow-x: auto;
    border-radius: var(--radius);
    border: 1px solid var(--border);
    background: var(--surface);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 540px;
  }
  thead th {
    text-align: left;
    padding: 0.7em 0.8em;
    font-family: "Oswald", sans-serif;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    font-size: 0.72rem;
    color: var(--text-muted);
    background: var(--surface-2);
    border-bottom: 2px solid var(--border);
    white-space: nowrap;
  }
  tbody td {
    padding: 0.55em 0.8em;
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
  }
  tbody tr:last-child td {
    border-bottom: none;
  }
  tr.in-playoffs td {
    background: color-mix(in srgb, var(--cyan) 8%, var(--surface));
  }
  .c-rank {
    width: 3em;
  }
  .rank-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.9em;
    height: 1.9em;
    border-radius: 50%;
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-weight: 700;
    font-size: 0.85rem;
    color: var(--text-muted);
  }
  .rank-badge.playoff {
    background: var(--cyan);
    border-color: var(--cyan);
    color: #fff;
  }
  .team-cell {
    display: flex;
    align-items: center;
    gap: 0.6em;
  }
  .avatar {
    flex: 0 0 auto;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background-size: cover;
    background-position: center;
    border: 1px solid var(--border);
  }
  .names {
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }
  .tname {
    font-weight: 600;
    color: var(--text);
    font-size: 0.92rem;
  }
  .mname {
    font-size: 0.74rem;
    color: var(--g999);
  }
  .c-rec b {
    color: var(--text);
    font-size: 1.02rem;
  }
  .c-rec .dash {
    color: var(--g999);
    margin: 0 1px;
  }
  .c-pf {
    font-variant-numeric: tabular-nums;
    color: var(--text-muted);
    white-space: nowrap;
  }
  .c-bar {
    min-width: 130px;
  }
  .bar-track {
    height: 9px;
    border-radius: 999px;
    background: var(--surface-2);
    overflow: hidden;
    border: 1px solid var(--border);
  }
  .bar-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--cyan), var(--purple-light));
    transition: width 0.4s ease;
  }
  .footnote {
    margin: 0.5em 0 0;
    font-size: 0.6rem;
    color: var(--g999);
    text-align: right;
  }
</style>
