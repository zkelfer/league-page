<script>
    import { getTeamFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';

    export let stats, leagueTeamManagers, onSelectTrade;

    const teamInfo = getTeamFromTeamManagers(leagueTeamManagers, stats.rosterId);

    const formatValue = (value) => {
        const sign = value >= 0 ? '+' : '';
        if (Math.abs(value) >= 1000) {
            return `${sign}${(value / 1000).toFixed(1)}k`;
        }
        return `${sign}${value}`;
    };

    const getNetValueColor = () => {
        if (stats.netValue > 500) return 'var(--lime)';
        if (stats.netValue < -500) return 'var(--pink)';
        return 'var(--g666)';
    };

    const getWinRate = () => {
        if (stats.totalTrades === 0) return '0%';
        return `${Math.round((stats.wins / stats.totalTrades) * 100)}%`;
    };
</script>

<style>
    .summaryCard {
        background-color: var(--fff);
        border-radius: 8px;
        padding: 1em;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .header {
        display: flex;
        align-items: center;
        margin-bottom: 1em;
        padding-bottom: 0.75em;
        border-bottom: 1px solid var(--eee);
    }

    .avatar {
        width: 48px;
        height: 48px;
        border-radius: 50%;
        margin-right: 0.75em;
        border: 2px solid var(--blueOne);
    }

    .teamName {
        font-size: 1.1em;
        font-weight: 500;
    }

    .totalTrades {
        font-size: 0.85em;
        color: var(--g666);
    }

    .statsGrid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 0.5em;
        margin-bottom: 1em;
    }

    .stat {
        text-align: center;
        padding: 0.5em;
        background-color: var(--eee);
        border-radius: 4px;
    }

    .statValue {
        font-size: 1.2em;
        font-weight: bold;
    }

    .statLabel {
        font-size: 0.7em;
        color: var(--g666);
        text-transform: uppercase;
    }

    .wins {
        color: var(--lime);
    }

    .losses {
        color: var(--pink);
    }

    .draws {
        color: var(--g666);
    }

    .tradeLinks {
        display: flex;
        gap: 0.5em;
        flex-wrap: wrap;
    }

    .tradeLink {
        font-size: 0.8em;
        padding: 0.3em 0.6em;
        background-color: var(--eee);
        border-radius: 4px;
        cursor: pointer;
        transition: background-color 0.2s;
    }

    .tradeLink:hover {
        background-color: var(--ddd);
    }

    .bestTrade {
        color: var(--lime);
    }

    .worstTrade {
        color: var(--pink);
    }

    @media (max-width: 400px) {
        .statsGrid {
            grid-template-columns: repeat(2, 1fr);
        }
    }
</style>

<div class="summaryCard">
    <div class="header">
        <img class="avatar" src="{teamInfo.avatar}" alt="{teamInfo.name} avatar"/>
        <div>
            <div class="teamName">{teamInfo.name}</div>
            <div class="totalTrades">{stats.totalTrades} trades</div>
        </div>
    </div>

    <div class="statsGrid">
        <div class="stat">
            <div class="statValue wins">{stats.wins}</div>
            <div class="statLabel">Wins</div>
        </div>
        <div class="stat">
            <div class="statValue losses">{stats.losses}</div>
            <div class="statLabel">Losses</div>
        </div>
        <div class="stat">
            <div class="statValue draws">{stats.draws}</div>
            <div class="statLabel">Draws</div>
        </div>
        <div class="stat">
            <div class="statValue" style="color: {getNetValueColor()}">{formatValue(stats.netValue)}</div>
            <div class="statLabel">Net Value</div>
        </div>
    </div>

    <div class="tradeLinks">
        {#if stats.bestTrade}
            <span class="tradeLink bestTrade" onclick={() => onSelectTrade(stats.bestTrade)}>
                Best Trade →
            </span>
        {/if}
        {#if stats.worstTrade && stats.worstTrade.id !== stats.bestTrade?.id}
            <span class="tradeLink worstTrade" onclick={() => onSelectTrade(stats.worstTrade)}>
                Worst Trade →
            </span>
        {/if}
    </div>
</div>
