<script>
    import { gotoManager } from '$lib/utils/helper';
    import { getAvatarFromTeamManagers, getTeamNameFromTeamManagers, renderManagerNames } from '$lib/utils/helperFunctions/universalFunctions';
    import { reveal } from '$lib/utils/blitzFx';
    import Sticker from '$lib/Blitz/Sticker.svelte';

    export let podiums;
    export let leagueTeamManagers;

    // Count championships per manager
    const getChampionshipCounts = () => {
        const counts = {};

        for (const podium of podiums) {
            const championRosterID = podium.champion;
            const year = podium.year;

            // Get the managers for this championship roster
            const managers = leagueTeamManagers.teamManagersMap[year]?.[championRosterID]?.managers || [];

            for (const managerID of managers) {
                if (!counts[managerID]) {
                    counts[managerID] = {
                        managerID,
                        championships: 0,
                        years: [],
                        latestYear: year,
                        latestRosterID: championRosterID
                    };
                }
                counts[managerID].championships++;
                counts[managerID].years.push(year);
                if (year > counts[managerID].latestYear) {
                    counts[managerID].latestYear = year;
                    counts[managerID].latestRosterID = championRosterID;
                }
            }
        }

        // Convert to array and sort by championship count (desc), then by most recent win
        return Object.values(counts).sort((a, b) => {
            if (b.championships !== a.championships) return b.championships - a.championships;
            return b.latestYear - a.latestYear;
        });
    };

    $: championshipCounts = getChampionshipCounts();
</script>

<style>
    .hall-of-champions {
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

    .champions-list {
        display: flex;
        flex-direction: column;
        gap: 0.75em;
    }

    .champion-row {
        display: flex;
        align-items: center;
        padding: 0.75em 1em;
        background: var(--f3f3f3);
        border-radius: 8px;
        box-shadow: 0px 2px 4px var(--boxShadowTwo);
        cursor: pointer;
        transition: transform 0.2s, box-shadow 0.2s;
    }

    .champion-row:hover {
        transform: translateY(-2px);
        box-shadow: 0px 4px 8px var(--boxShadowOne);
    }

    .rank {
        font-size: 1.2em;
        font-weight: 700;
        color: var(--g999);
        width: 30px;
        text-align: center;
    }

    .avatar {
        width: 45px;
        height: 45px;
        border-radius: 50%;
        border: 2px solid var(--ddd);
        margin: 0 1em;
    }

    .info {
        flex: 1;
    }

    .team-name {
        font-weight: 600;
        font-size: 1em;
    }

    .manager-names {
        font-size: 0.8em;
        color: var(--g999);
        font-style: italic;
    }

    .trophies {
        display: flex;
        align-items: center;
        gap: 0.25em;
    }

    .trophy {
        font-size: 1.3em;
    }

    .championship-count {
        font-weight: 700;
        font-size: 1.2em;
        margin-left: 0.5em;
        color: var(--blueOne);
    }

    .years {
        font-size: 0.75em;
        color: var(--g999);
        margin-top: 0.25em;
    }

    @media (max-width: 540px) {
        .champion-row {
            padding: 0.5em 0.75em;
        }

        .avatar {
            width: 35px;
            height: 35px;
            margin: 0 0.5em;
        }

        .team-name {
            font-size: 0.9em;
        }

        .trophy {
            font-size: 1.1em;
        }
    }
</style>

<div class="hall-of-champions">
    <h3 class="section-title blitz-glint" use:reveal>Hall of Champions</h3>

    {#if championshipCounts.length > 0}
        <div class="champions-list">
            {#each championshipCounts as champion, ix}
                <div
                    class="champion-row"
                    onclick={() => gotoManager({
                        leagueTeamManagers,
                        managerID: champion.managerID,
                        year: champion.latestYear
                    })}
                >
                    <span class="rank">{ix + 1}</span>
                    <img
                        class="avatar"
                        src={leagueTeamManagers.users[champion.managerID]?.avatar
                            ? `https://sleepercdn.com/avatars/thumbs/${leagueTeamManagers.users[champion.managerID].avatar}`
                            : getAvatarFromTeamManagers(leagueTeamManagers, champion.latestRosterID, champion.latestYear)}
                        alt="avatar"
                    />
                    <div class="info">
                        <div class="team-name">
                            {leagueTeamManagers.users[champion.managerID]?.display_name ||
                             getTeamNameFromTeamManagers(leagueTeamManagers, champion.latestRosterID, champion.latestYear)}
                            {#if ix === 0}
                                <Sticker icon="👑" title="Most championships all-time" />
                            {/if}
                        </div>
                        <div class="years">{champion.years.sort((a, b) => a - b).join(', ')}</div>
                    </div>
                    <div class="trophies">
                        {#each Array(Math.min(champion.championships, 5)) as _}
                            <span class="trophy">&#127942;</span>
                        {/each}
                        {#if champion.championships > 5}
                            <span class="championship-count">x{champion.championships}</span>
                        {/if}
                    </div>
                </div>
            {/each}
        </div>
    {:else}
        <p>No championship data available yet.</p>
    {/if}
</div>
