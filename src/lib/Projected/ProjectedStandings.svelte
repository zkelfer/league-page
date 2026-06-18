<script>
  export let standings = [];
  export let teamFor; // (rosterId) => roster object
  export let playoffTeams = 4;
  export let champion = null; // this run's Grand Finale winner { rosterId, odds, seed, isUpset }
  export let trials = null; // number of simulated seasons (e.g. 2000)

  // The Grand Finale team for the header callout.
  $: champTeam =
    champion?.rosterId != null ? teamFor?.(champion.rosterId) : null;
  $: champOddsPct =
    champion?.odds != null ? Math.round(champion.odds * 100) : null;

  const defaultAvatar =
    "https://sleepercdn.com/images/v2/icons/player_default.webp";

  // Strength bar is scaled to the strongest team IN THIS scenario.
  $: maxStrength = Math.max(
    1,
    ...standings.map((s) => s.scenarioStrength ?? 0),
  );

  // Which "Why it ranks here" panels are expanded (rosterId set).
  let openRows = new Set();
  function toggle(rid) {
    if (openRows.has(rid)) openRows.delete(rid);
    else openRows.add(rid);
    openRows = openRows; // reassign so Svelte reacts
  }

  const fmtVal = (v) =>
    (v ?? 0).toLocaleString("en-US", { maximumFractionDigits: 0 });

  // titleOdds is 0–1 → "49%".
  const fmtPct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;

  // Human label + accent for the fragility driver.
  const fragilityLabel = (driver = "") => {
    if (driver === "rb-reliance") return "RB-reliant";
    if (driver === "star-concentration") return "star-concentrated";
    if (driver === "injuries") return "injury-exposed";
    return driver || "balanced";
  };
  // Fragility 0-1 → "rock-solid / steady / boom-bust" headline phrasing.
  const fragilityTier = (score = 0) => {
    if (score >= 0.5) return "boom/bust";
    if (score >= 0.2) return "some risk";
    return "rock-solid";
  };
</script>

<section class="standings">
  <div class="head">
    <span class="kicker blitz-mono">Grand Finale</span>
    <h2 class="section-title blitz-title">Projected Standings</h2>
  </div>

  {#if champTeam}
    <div class="finale" class:upset={champion?.isUpset}>
      <span class="crown" aria-hidden="true"
        >{champion?.isUpset ? "🎲" : "🏆"}</span
      >
      <div class="finale-body">
        <p class="finale-line">
          The Grand Finale season the sim drew:
          <b>{champTeam.teamName ?? `Roster ${champion.rosterId}`}</b>
          {#if champOddsPct != null}
            <span class="finale-odds blitz-mono"
              >won this run · {champOddsPct}% title odds</span
            >
          {/if}
        </p>
        {#if champion?.isUpset}
          <span class="upset-badge blitz-mono"
            >UPSET — won as the {champion.seed}-seed</span
          >
        {/if}
      </div>
    </div>
  {/if}

  <p class="sub">
    This is <em>one</em> simulated season the sim drew{#if trials}
      out of {trials.toLocaleString("en-US")}{/if} — the standings & W-L below are
    that run's actual finish, while Title % and Playoff % are the averages across
    every sim. Top {playoffTeams} make the bracket.
  </p>

  <div class="scroll">
    <table>
      <thead>
        <tr>
          <th class="c-rank">#</th>
          <th class="c-team">Team</th>
          <th class="c-rec">Proj. W-L</th>
          <th class="c-playoff">Playoff %</th>
          <th class="c-title">Title %</th>
          <th class="c-pf">Proj. PF</th>
          <th class="c-bar">Projected Strength</th>
          <th class="c-why" aria-label="Why it ranks here"></th>
        </tr>
      </thead>
      <tbody>
        {#each standings as s (s.rosterId)}
          {@const t = teamFor(s.rosterId)}
          {@const d = t?.drivers}
          {@const pct = Math.round(
            ((s.scenarioStrength ?? 0) / maxStrength) * 100,
          )}
          {@const open = openRows.has(s.rosterId)}
          <tr class:in-playoffs={s.rank <= playoffTeams} class:open>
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
            <td class="c-playoff">
              <span
                class="playoff-odds"
                class:strong={(s.playoffOdds ?? 0) >= 0.6}
                >{fmtPct(s.playoffOdds)}</span
              >
            </td>
            <td class="c-title">
              <div class="title-cell">
                <span
                  class="title-odds"
                  class:hot={(s.titleOdds ?? 0) >= 0.25}
                  >{fmtPct(s.titleOdds)}</span
                >
                {#if s.shotgunWeeks != null}
                  <span class="shotgun blitz-mono"
                    >~{(s.shotgunWeeks ?? 0).toFixed(1)} low wks</span
                  >
                {/if}
              </div>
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
            <td class="c-why">
              {#if t?.why || d}
                <button
                  class="why-toggle"
                  class:open
                  on:click={() => toggle(s.rosterId)}
                  aria-expanded={open}
                  aria-label="Why {t?.teamName ??
                    `Roster ${s.rosterId}`} ranks here"
                >
                  <span class="why-text">Why</span>
                  <span class="caret" aria-hidden="true">▾</span>
                </button>
              {/if}
            </td>
          </tr>

          {#if open && (t?.why || d)}
            {@const f = d?.fragility}
            <tr class="why-row">
              <td colspan="8">
                <div class="why-panel">
                  {#if t?.why}
                    <p class="why-head">{t.why}</p>
                  {/if}

                  <div class="chips">
                    {#each d?.bestRooms ?? [] as room}
                      <span class="chip good" style="--c:var(--{room.pos})">
                        <span class="chip-k">Best</span>
                        <b>{room.pos} #{room.rank}</b>
                        {#if room.anchor?.name}<span class="chip-anchor"
                            >{room.anchor.name}</span
                          >{/if}
                      </span>
                    {/each}
                    {#each d?.worstRooms ?? [] as room}
                      <span class="chip bad" style="--c:var(--{room.pos})">
                        <span class="chip-k">Thin</span>
                        <b>{room.pos} #{room.rank}</b>
                        {#if room.anchor?.name}<span class="chip-anchor"
                            >{room.anchor.name}</span
                          >{/if}
                      </span>
                    {/each}

                    {#if f}
                      <span
                        class="chip frag"
                        title="Fragility score (0–1)"
                        style="--meter:{Math.round((f.score ?? 0) * 100)}%"
                      >
                        <span class="chip-k">{fragilityTier(f.score)}</span>
                        <b>{fragilityLabel(f.driver)}</b>
                        <span class="meter" aria-hidden="true"
                          ><span class="meter-fill"></span></span
                        >
                        <span class="meter-num"
                          >{(f.score ?? 0).toFixed(2)}</span
                        >
                      </span>
                    {/if}
                  </div>

                  {#if d?.byeRisk}
                    <p class="landmine">
                      <span class="warn" aria-hidden="true">⚠</span>
                      <b>Week {d.byeRisk.week} bye</b> sits
                      {(d.byeRisk.players ?? []).map((p) => p.name).join(", ")} —
                      ~{fmtVal(d.byeRisk.lostValue)} value off the field.
                    </p>
                  {/if}

                  {#if d?.injuries?.length}
                    <div class="injuries">
                      <span class="inj-k blitz-mono">Injuries</span>
                      {#each d.injuries as inj (inj.name)}
                        <span class="inj">
                          <b>{inj.name}</b>
                          {#if inj.position}<span class="inj-pos"
                              >{inj.position}</span
                            >{/if}
                          {#if inj.status}<span class="inj-status"
                              >{inj.status}</span
                            >{/if}
                        </span>
                      {/each}
                    </div>
                  {/if}
                </div>
              </td>
            </tr>
          {/if}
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
  .head {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0.5em 0.7em;
  }
  .kicker {
    font-size: 0.66rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--gold);
    padding: 0.18em 0.6em;
    border: 1px solid color-mix(in srgb, var(--gold) 45%, var(--border));
    border-radius: 999px;
    background: var(--surface-glass);
  }
  .section-title {
    margin: 0 0 0.15em;
    font-size: 1.5rem;
  }
  .sub {
    margin: 0.5em 0 0.9em;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  /* --- Grand Finale callout --- */
  .finale {
    display: flex;
    align-items: center;
    gap: 0.7em;
    margin: 0.7em 0 0;
    padding: 0.6em 0.85em;
    border-radius: var(--radius-sm);
    background: var(--surface-glass);
    border: 1px solid color-mix(in srgb, var(--gold) 40%, var(--border));
    border-left: 4px solid var(--gold);
  }
  .finale.upset {
    border-color: color-mix(in srgb, var(--pink) 45%, var(--border));
    border-left-color: var(--pink);
  }
  .finale .crown {
    font-size: 1.5rem;
    line-height: 1;
    flex: 0 0 auto;
  }
  .finale-body {
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4em 0.6em;
  }
  .finale-line {
    margin: 0;
    color: var(--text);
    font-size: 0.92rem;
    line-height: 1.4;
  }
  .finale-line b {
    color: var(--text);
  }
  .finale-odds {
    font-size: 0.62rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--gold);
    white-space: nowrap;
  }
  .upset-badge {
    font-size: 0.6rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--pink);
    padding: 0.2em 0.6em;
    border: 1px solid color-mix(in srgb, var(--pink) 50%, var(--border));
    border-radius: 999px;
    background: color-mix(in srgb, var(--pink) 10%, var(--surface));
    white-space: nowrap;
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
    min-width: 600px;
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
  .c-playoff {
    white-space: nowrap;
  }
  .playoff-odds {
    font-family: "Roboto Mono", monospace;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    font-size: 0.92rem;
    color: var(--text-muted);
  }
  .playoff-odds.strong {
    color: var(--cyan);
  }
  .c-title {
    white-space: nowrap;
  }
  .title-cell {
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }
  .title-odds {
    font-family: "Roboto Mono", monospace;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    font-size: 0.96rem;
    color: var(--text);
  }
  .title-odds.hot {
    color: var(--gold);
    text-shadow: var(--glow-gold);
  }
  .shotgun {
    font-size: 0.56rem;
    letter-spacing: 0.04em;
    color: var(--g999);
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

  /* --- "Why it ranks here" --- */
  .c-why {
    width: 4.5em;
    text-align: right;
  }
  .why-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.3em;
    padding: 0.25em 0.55em;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--surface-2);
    color: var(--text-muted);
    font-family: "Roboto Mono", monospace;
    font-size: 0.6rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    transition:
      border-color 0.14s ease,
      color 0.14s ease;
  }
  .why-toggle:hover {
    border-color: var(--border-hot);
    color: var(--text);
  }
  .why-toggle .caret {
    transition: transform 0.18s ease;
    font-size: 0.7rem;
  }
  .why-toggle.open {
    border-color: var(--gold);
    color: var(--text);
  }
  .why-toggle.open .caret {
    transform: rotate(180deg);
  }
  tr.open td {
    border-bottom-color: transparent;
  }
  .why-row td {
    padding: 0;
    background: var(--surface-2);
  }
  .why-panel {
    padding: 0.9em 1em 1em;
    border-left: 4px solid var(--gold);
  }
  .why-head {
    margin: 0 0 0.7em;
    color: var(--text);
    font-size: 0.92rem;
    line-height: 1.4;
    font-weight: 600;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4em;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.28em 0.6em;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--border);
    font-size: 0.74rem;
    color: var(--text);
  }
  .chip b {
    font-weight: 700;
    white-space: nowrap;
  }
  .chip-k {
    font-family: "Roboto Mono", monospace;
    font-size: 0.56rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--text-muted);
  }
  .chip-anchor {
    color: var(--text-muted);
    font-style: italic;
    font-size: 0.7rem;
  }
  .chip.good {
    box-shadow: inset 3px 0 0 0 var(--c, var(--lime));
  }
  .chip.good .chip-k {
    color: var(--lime);
  }
  .chip.bad {
    box-shadow: inset 3px 0 0 0 var(--c, var(--pink));
  }
  .chip.bad .chip-k {
    color: var(--pink);
  }
  .chip.frag {
    box-shadow: inset 3px 0 0 0 var(--orange);
  }
  .chip.frag .chip-k {
    color: var(--orange);
  }
  .meter {
    display: inline-block;
    width: 36px;
    height: 6px;
    border-radius: 999px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    overflow: hidden;
  }
  .meter-fill {
    display: block;
    height: 100%;
    width: var(--meter, 0%);
    background: linear-gradient(90deg, var(--gold), var(--orange));
  }
  .meter-num {
    font-family: "Roboto Mono", monospace;
    font-size: 0.62rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .landmine {
    margin: 0.8em 0 0;
    padding: 0.55em 0.7em;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--orange) 12%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--orange) 40%, var(--border));
    color: var(--text);
    font-size: 0.82rem;
    line-height: 1.4;
  }
  .landmine .warn {
    color: var(--orange);
    margin-right: 0.25em;
  }
  .injuries {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4em;
    margin-top: 0.8em;
  }
  .inj-k {
    font-size: 0.58rem;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--pink);
  }
  .inj {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    padding: 0.22em 0.55em;
    border-radius: 999px;
    background: color-mix(in srgb, var(--pink) 10%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--pink) 35%, var(--border));
    font-size: 0.74rem;
    color: var(--text);
  }
  .inj-pos {
    font-family: "Roboto Mono", monospace;
    font-size: 0.58rem;
    color: var(--text-muted);
  }
  .inj-status {
    font-family: "Roboto Mono", monospace;
    font-size: 0.58rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--pink);
  }
</style>
