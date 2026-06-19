<script>
    import { gotoManager } from '$lib/utils/helper';
    import { reveal } from '$lib/utils/blitzFx';

    export let transactionTotals;
    export let leagueTeamManagers;

    // Get top traders and total trades
    const getTradeStats = () => {
        const allTime = transactionTotals?.allTime || {};

        const traders = Object.entries(allTime).map(([managerID, totals]) => ({
            managerID,
            trades: totals.trade || 0,
            waivers: totals.waiver || 0
        }));

        traders.sort((a, b) => b.trades - a.trades);

        const totalTrades = traders.reduce((sum, t) => sum + t.trades, 0) / 2; // Divide by 2 since each trade counts for multiple managers

        return {
            topTraders: traders.slice(0, 3),
            totalTrades: Math.round(totalTrades)
        };
    };

    $: tradeStats = getTradeStats();
</script>

<style>
    .trade-activity {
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

    .trade-content {
        display: flex;
        gap: 1.5em;
        align-items: flex-start;
    }

    .top-traders {
        flex: 2;
    }

    .traders-list {
        display: flex;
        flex-direction: column;
        gap: 0.5em;
    }

    .trader-row {
        display: flex;
        align-items: center;
        padding: 0.5em 0.75em;
        background: var(--f3f3f3);
        border-radius: 6px;
        cursor: pointer;
        transition: transform 0.2s, box-shadow 0.2s;
    }

    .trader-row:hover {
        transform: translateY(-1px);
        box-shadow: 0px 2px 6px var(--boxShadowTwo);
    }

    .rank {
        font-size: 1em;
        font-weight: 700;
        color: var(--g999);
        width: 25px;
    }

    .avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid var(--ddd);
        margin: 0 0.75em;
    }

    .name {
        flex: 1;
        font-size: 0.9em;
    }

    .trade-count {
        font-weight: 700;
        color: var(--blueOne);
    }

    .total-trades-card {
        flex: 1;
        background: var(--blueOne);
        color: #fff;
        border-radius: 8px;
        padding: 1.25em;
        text-align: center;
    }

    .total-label {
        font-size: 0.8em;
        text-transform: uppercase;
        opacity: 0.9;
    }

    .total-value {
        font-size: 2.5em;
        font-weight: 700;
        margin: 0.1em 0;
    }

    .total-subtext {
        font-size: 0.75em;
        opacity: 0.8;
    }

    .sub-label {
        font-size: 0.8em;
        color: var(--g999);
        margin-bottom: 0.5em;
    }

    @media (max-width: 540px) {
        .trade-content {
            flex-direction: column;
        }

        .top-traders, .total-trades-card {
            width: 100%;
        }

        .total-trades-card {
            order: -1;
        }

        .total-value {
            font-size: 2em;
        }
    }
</style>

<div class="trade-activity">
    <h3 class="section-title blitz-glint" use:reveal>Trade Activity</h3>

    <div class="trade-content">
        <div class="top-traders">
            <div class="sub-label">Most Active Traders</div>
            <div class="traders-list">
                {#each tradeStats.topTraders as trader, ix}
                    <div
                        class="trader-row"
                        onclick={() => gotoManager({leagueTeamManagers, managerID: trader.managerID})}
                    >
                        <span class="rank">{ix + 1}.</span>
                        <img
                            class="avatar"
                            src={leagueTeamManagers.users[trader.managerID]?.avatar
                                ? `https://sleepercdn.com/avatars/thumbs/${leagueTeamManagers.users[trader.managerID].avatar}`
                                : 'https://sleepercdn.com/images/v2/icons/player_default.webp'}
                            alt="avatar"
                        />
                        <span class="name">
                            {leagueTeamManagers.users[trader.managerID]?.display_name || 'Unknown'}
                        </span>
                        <span class="trade-count">{trader.trades} trades</span>
                    </div>
                {/each}
            </div>
        </div>

        <div class="total-trades-card">
            <div class="total-label">Total Trades</div>
            <div class="total-value">{tradeStats.totalTrades}</div>
            <div class="total-subtext">in league history</div>
        </div>
    </div>
</div>
