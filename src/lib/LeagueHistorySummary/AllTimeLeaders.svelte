<script>
    import { gotoManager, round } from '#lib/utils/helper';
    import { getAvatarFromTeamManagers, getTeamNameFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';
    import { reveal, countUp } from '#lib/utils/blitzFx';
    import Sticker from '#lib/Blitz/Sticker.svelte';

    export let recordsData;
    export let leagueTeamManagers;

    $: regularSeasonData = recordsData?.regularSeasonData;
    $: leagueManagerRecords = regularSeasonData?.leagueManagerRecords || {};
    $: leagueWeekHighs = regularSeasonData?.leagueWeekHighs || [];

    // Get top manager by wins
    const getLeaderByField = (field, sortDesc = true) => {
        const managers = Object.entries(leagueManagerRecords).map(([managerID, record]) => ({
            managerID,
            ...record
        }));

        if (sortDesc) {
            managers.sort((a, b) => b[field] - a[field]);
        } else {
            managers.sort((a, b) => a[field] - b[field]);
        }

        return managers[0] || null;
    };

    // Calculate win percentage
    const getWinPercentageLeader = () => {
        const managers = Object.entries(leagueManagerRecords).map(([managerID, record]) => {
            const totalGames = record.wins + record.losses + (record.ties || 0);
            const winPct = totalGames > 0 ? (record.wins / totalGames) * 100 : 0;
            return {
                managerID,
                ...record,
                winPct
            };
        });

        // Filter out managers with very few games
        const filtered = managers.filter(m => (m.wins + m.losses + (m.ties || 0)) >= 10);
        filtered.sort((a, b) => b.winPct - a.winPct);

        return filtered[0] || managers.sort((a, b) => b.winPct - a.winPct)[0] || null;
    };

    $: winsLeader = getLeaderByField('wins');
    $: pointsLeader = getLeaderByField('fptsFor');
    $: winPctLeader = getWinPercentageLeader();
    $: weekHighLeader = leagueWeekHighs[0] || null;
</script>

<style>
    .all-time-leaders {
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

    .leaders-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 1em;
    }

    .leader-card {
        background: var(--f3f3f3);
        border-radius: 8px;
        padding: 1em;
        box-shadow: 0px 2px 4px var(--boxShadowTwo);
        cursor: pointer;
        transition: transform 0.2s, box-shadow 0.2s;
    }

    .leader-card:hover {
        transform: translateY(-2px);
        box-shadow: 0px 4px 8px var(--boxShadowOne);
    }

    .card-label {
        font-size: 0.75em;
        text-transform: uppercase;
        color: var(--g999);
        font-weight: 600;
        margin-bottom: 0.5em;
    }

    .card-content {
        display: flex;
        align-items: center;
        gap: 0.75em;
    }

    .avatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 2px solid var(--ddd);
    }

    .info {
        flex: 1;
        min-width: 0;
    }

    .name {
        font-weight: 600;
        font-size: 0.95em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .stat {
        font-size: 1.4em;
        font-weight: 700;
        color: var(--blueOne);
    }

    .stat-label {
        font-size: 0.7em;
        color: var(--g999);
    }

    @media (max-width: 540px) {
        .leaders-grid {
            grid-template-columns: 1fr;
        }

        .leader-card {
            padding: 0.75em;
        }

        .avatar {
            width: 35px;
            height: 35px;
        }

        .stat {
            font-size: 1.2em;
        }
    }
</style>

<div class="all-time-leaders">
    <h3 class="section-title blitz-glint" use:reveal>All-Time Leaders</h3>

    <div class="leaders-grid">
        {#if winsLeader}
            <div
                class="leader-card"
                onclick={() => gotoManager({leagueTeamManagers, managerID: winsLeader.managerID})}
            >
                <div class="card-label">Most Wins <Sticker icon="👑" title="All-time wins leader" /></div>
                <div class="card-content">
                    <img
                        class="avatar"
                        src={leagueTeamManagers.users[winsLeader.managerID]?.avatar
                            ? `https://sleepercdn.com/avatars/thumbs/${leagueTeamManagers.users[winsLeader.managerID].avatar}`
                            : 'https://sleepercdn.com/images/v2/icons/player_default.webp'}
                        alt="avatar"
                    />
                    <div class="info">
                        <div class="name">
                            {leagueTeamManagers.users[winsLeader.managerID]?.display_name || 'Unknown'}
                        </div>
                    </div>
                    <div class="stat">
                        <span use:countUp={{ value: winsLeader.wins }}>{winsLeader.wins}</span>
                        <span class="stat-label">W</span>
                    </div>
                </div>
            </div>
        {/if}

        {#if pointsLeader}
            <div
                class="leader-card"
                onclick={() => gotoManager({leagueTeamManagers, managerID: pointsLeader.managerID})}
            >
                <div class="card-label">Most Total Points</div>
                <div class="card-content">
                    <img
                        class="avatar"
                        src={leagueTeamManagers.users[pointsLeader.managerID]?.avatar
                            ? `https://sleepercdn.com/avatars/thumbs/${leagueTeamManagers.users[pointsLeader.managerID].avatar}`
                            : 'https://sleepercdn.com/images/v2/icons/player_default.webp'}
                        alt="avatar"
                    />
                    <div class="info">
                        <div class="name">
                            {leagueTeamManagers.users[pointsLeader.managerID]?.display_name || 'Unknown'}
                        </div>
                    </div>
                    <div class="stat">
                        <span use:countUp={{ value: round(pointsLeader.fptsFor) }}>{round(pointsLeader.fptsFor)}</span>
                        <span class="stat-label">PTS</span>
                    </div>
                </div>
            </div>
        {/if}

        {#if weekHighLeader}
            <div
                class="leader-card"
                onclick={() => gotoManager({leagueTeamManagers, rosterID: weekHighLeader.rosterID, year: weekHighLeader.year})}
            >
                <div class="card-label">Highest Single Week</div>
                <div class="card-content">
                    <img
                        class="avatar"
                        src={getAvatarFromTeamManagers(leagueTeamManagers, weekHighLeader.rosterID, weekHighLeader.year)}
                        alt="avatar"
                    />
                    <div class="info">
                        <div class="name">
                            {getTeamNameFromTeamManagers(leagueTeamManagers, weekHighLeader.rosterID, weekHighLeader.year)}
                        </div>
                    </div>
                    <div class="stat">
                        <span use:countUp={{ value: round(weekHighLeader.fpts) }}>{round(weekHighLeader.fpts)}</span>
                        <span class="stat-label">PTS</span>
                    </div>
                </div>
            </div>
        {/if}

        {#if winPctLeader}
            <div
                class="leader-card"
                onclick={() => gotoManager({leagueTeamManagers, managerID: winPctLeader.managerID})}
            >
                <div class="card-label">Best Win %</div>
                <div class="card-content">
                    <img
                        class="avatar"
                        src={leagueTeamManagers.users[winPctLeader.managerID]?.avatar
                            ? `https://sleepercdn.com/avatars/thumbs/${leagueTeamManagers.users[winPctLeader.managerID].avatar}`
                            : 'https://sleepercdn.com/images/v2/icons/player_default.webp'}
                        alt="avatar"
                    />
                    <div class="info">
                        <div class="name">
                            {leagueTeamManagers.users[winPctLeader.managerID]?.display_name || 'Unknown'}
                        </div>
                    </div>
                    <div class="stat">
                        <span use:countUp={{ value: winPctLeader.winPct, decimals: 1 }}>{winPctLeader.winPct.toFixed(1)}</span>
                        <span class="stat-label">%</span>
                    </div>
                </div>
            </div>
        {/if}
    </div>
</div>
