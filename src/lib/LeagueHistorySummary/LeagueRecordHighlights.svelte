<script>
    import { gotoManager, round } from '$lib/utils/helper';
    import { getAvatarFromTeamManagers, getTeamNameFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
    import { reveal } from '$lib/utils/blitzFx';

    export let recordsData;
    export let leagueTeamManagers;

    $: regularSeasonData = recordsData?.regularSeasonData;
    $: biggestBlowout = regularSeasonData?.allTimeBiggestBlowouts?.[0] || null;
    $: closestGame = regularSeasonData?.allTimeClosestMatchups?.[0] || null;
</script>

<style>
    .record-highlights {
        margin: 2em 0;
    }

    .section-title {
        font-size: 1.3em;
        font-weight: 600;
        color: var(--blueOne);
        margin-bottom: 1em;
        padding-bottom: 0.5em;
        border-bottom: 2px solid var(--blueOne);
    }

    .highlights-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 1em;
    }

    .highlight-card {
        background: var(--f3f3f3);
        border-radius: 8px;
        padding: 1em;
        box-shadow: 0px 2px 4px var(--boxShadowTwo);
    }

    .card-label {
        font-size: 0.75em;
        text-transform: uppercase;
        color: var(--g999);
        font-weight: 600;
        margin-bottom: 0.75em;
    }

    .matchup {
        display: flex;
        flex-direction: column;
        gap: 0.5em;
    }

    .team-row {
        display: flex;
        align-items: center;
        gap: 0.5em;
        cursor: pointer;
        padding: 0.25em;
        border-radius: 4px;
        transition: background-color 0.2s;
    }

    .team-row:hover {
        background-color: var(--ebebeb);
    }

    .avatar {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 1px solid var(--ddd);
    }

    .team-name {
        flex: 1;
        font-size: 0.9em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .score {
        font-weight: 700;
        font-size: 0.95em;
    }

    .winner .score {
        color: var(--blueOne);
    }

    .vs-divider {
        text-align: center;
        font-size: 0.7em;
        color: var(--g999);
        font-style: italic;
    }

    .differential {
        text-align: center;
        margin-top: 0.75em;
        padding-top: 0.5em;
        border-top: 1px solid var(--ddd);
    }

    .diff-label {
        font-size: 0.7em;
        color: var(--g999);
    }

    .diff-value {
        font-size: 1.3em;
        font-weight: 700;
        color: var(--blueOne);
    }

    .week-info {
        font-size: 0.75em;
        color: var(--g999);
        text-align: center;
        margin-top: 0.5em;
    }

    @media (max-width: 540px) {
        .highlights-grid {
            grid-template-columns: 1fr;
        }

        .highlight-card {
            padding: 0.75em;
        }

        .team-name {
            font-size: 0.85em;
        }
    }
</style>

<div class="record-highlights">
    <h3 class="section-title blitz-glint" use:reveal>League Records</h3>

    <div class="highlights-grid">
        {#if biggestBlowout}
            <div class="highlight-card">
                <div class="card-label">Biggest Blowout</div>
                <div class="matchup">
                    <div
                        class="team-row winner"
                        onclick={() => gotoManager({leagueTeamManagers, rosterID: biggestBlowout.home.rosterID, year: biggestBlowout.year})}
                    >
                        <img
                            class="avatar"
                            src={getAvatarFromTeamManagers(leagueTeamManagers, biggestBlowout.home.rosterID, biggestBlowout.year)}
                            alt="winner"
                        />
                        <span class="team-name">
                            {getTeamNameFromTeamManagers(leagueTeamManagers, biggestBlowout.home.rosterID, biggestBlowout.year)}
                        </span>
                        <span class="score">{round(biggestBlowout.home.fpts)}</span>
                    </div>
                    <div class="vs-divider">vs</div>
                    <div
                        class="team-row"
                        onclick={() => gotoManager({leagueTeamManagers, rosterID: biggestBlowout.away.rosterID, year: biggestBlowout.year})}
                    >
                        <img
                            class="avatar"
                            src={getAvatarFromTeamManagers(leagueTeamManagers, biggestBlowout.away.rosterID, biggestBlowout.year)}
                            alt="loser"
                        />
                        <span class="team-name">
                            {getTeamNameFromTeamManagers(leagueTeamManagers, biggestBlowout.away.rosterID, biggestBlowout.year)}
                        </span>
                        <span class="score">{round(biggestBlowout.away.fpts)}</span>
                    </div>
                </div>
                <div class="differential">
                    <span class="diff-label">Margin: </span>
                    <span class="diff-value">{round(biggestBlowout.differential)}</span>
                </div>
                <div class="week-info">{biggestBlowout.year} Week {biggestBlowout.week}</div>
            </div>
        {/if}

        {#if closestGame}
            <div class="highlight-card">
                <div class="card-label">Closest Game</div>
                <div class="matchup">
                    <div
                        class="team-row winner"
                        onclick={() => gotoManager({leagueTeamManagers, rosterID: closestGame.home.rosterID, year: closestGame.year})}
                    >
                        <img
                            class="avatar"
                            src={getAvatarFromTeamManagers(leagueTeamManagers, closestGame.home.rosterID, closestGame.year)}
                            alt="winner"
                        />
                        <span class="team-name">
                            {getTeamNameFromTeamManagers(leagueTeamManagers, closestGame.home.rosterID, closestGame.year)}
                        </span>
                        <span class="score">{round(closestGame.home.fpts)}</span>
                    </div>
                    <div class="vs-divider">vs</div>
                    <div
                        class="team-row"
                        onclick={() => gotoManager({leagueTeamManagers, rosterID: closestGame.away.rosterID, year: closestGame.year})}
                    >
                        <img
                            class="avatar"
                            src={getAvatarFromTeamManagers(leagueTeamManagers, closestGame.away.rosterID, closestGame.year)}
                            alt="loser"
                        />
                        <span class="team-name">
                            {getTeamNameFromTeamManagers(leagueTeamManagers, closestGame.away.rosterID, closestGame.year)}
                        </span>
                        <span class="score">{round(closestGame.away.fpts)}</span>
                    </div>
                </div>
                <div class="differential">
                    <span class="diff-label">Margin: </span>
                    <span class="diff-value">{round(closestGame.differential)}</span>
                </div>
                <div class="week-info">{closestGame.year} Week {closestGame.week}</div>
            </div>
        {/if}
    </div>
</div>
