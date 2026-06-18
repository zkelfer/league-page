<script>
    import Select, { Option } from '@smui/select';
    import Button from '@smui/button';
    import TradeCard from './TradeCard.svelte';
    import ManagerSummary from './ManagerSummary.svelte';
    import Pagination from '../Pagination.svelte';
    import { analyzeAllTrades, analyzeTradeWithHindsight } from '$lib/utils/helperFunctions/tradeAnalysis';
    import { goto } from '$app/navigation';

    export let transactions, playersInfo, playerValues, drafts, leagueTeamManagers, selectedManager, selectedSeason;

    const perPage = 10;
    let page = 0;
    let showHindsight = false;

    // Analyze all trades
    const { analyzedTrades: baseTrades, managerStats } = analyzeAllTrades(
        transactions,
        playerValues,
        playersInfo.players,
        drafts,
        leagueTeamManagers
    );

    // Apply hindsight analysis to all trades
    const analyzedTrades = baseTrades.map(trade => analyzeTradeWithHindsight(trade));

    // Get unique seasons from trades
    const seasons = [...new Set(analyzedTrades.map(t => t.season))].sort((a, b) => b - a);

    // Get managers who have traded
    const tradingManagers = Object.values(managerStats)
        .filter(s => s.totalTrades > 0)
        .sort((a, b) => b.netValue - a.netValue);

    // Filter trades based on selection
    $: filteredTrades = analyzedTrades.filter(trade => {
        if (selectedManager && !trade.sides.some(s => s.rosterId === selectedManager)) {
            return false;
        }
        if (selectedSeason && trade.season !== selectedSeason) {
            return false;
        }
        return true;
    });

    // Paginate
    $: totalTrades = filteredTrades.length;
    $: displayTrades = filteredTrades.slice(page * perPage, (page + 1) * perPage);

    // Selected manager stats
    $: selectedManagerStats = selectedManager ? managerStats[selectedManager] : null;

    const updateUrl = () => {
        const params = new URLSearchParams();
        if (selectedManager) params.set('manager', selectedManager.toString());
        if (selectedSeason) params.set('season', selectedSeason.toString());
        const query = params.toString();
        goto(`/trade-review${query ? '?' + query : ''}`, { replaceState: true, noScroll: true });
    };

    const handleManagerChange = (value) => {
        selectedManager = value === 'all' ? null : parseInt(value);
        page = 0;
        updateUrl();
    };

    const handleSeasonChange = (value) => {
        selectedSeason = value === 'all' ? null : parseInt(value);
        page = 0;
        updateUrl();
    };

    const scrollToTrade = (trade) => {
        // Clear filters to ensure trade is visible
        selectedManager = null;
        selectedSeason = trade.season;
        page = 0;
        updateUrl();

        // Find the trade in the list and scroll to it
        setTimeout(() => {
            const tradeIndex = filteredTrades.findIndex(t => t.id === trade.id);
            if (tradeIndex >= 0) {
                page = Math.floor(tradeIndex / perPage);
            }
        }, 100);
    };

    let el;
    $: top = el?.getBoundingClientRect() ? el?.getBoundingClientRect().top : 0;

    const getTeamName = (rosterId) => {
        const team = leagueTeamManagers.teamManagersMap;
        const currentSeason = Object.keys(team).sort((a, b) => b - a)[0];
        return team[currentSeason]?.[rosterId]?.team?.name || `Team ${rosterId}`;
    };
</script>

<style>
    .tradeReview {
        width: 100%;
    }

    h4 {
        text-align: center;
        margin-bottom: 1em;
    }

    .filters {
        display: flex;
        gap: 1em;
        flex-wrap: wrap;
        justify-content: center;
        margin-bottom: 1.5em;
    }

    .summarySection {
        margin-bottom: 2em;
    }

    .summaryGrid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 1em;
    }

    .tradesSection {
        margin-top: 1em;
    }

    .sectionTitle {
        font-size: 1.1em;
        font-weight: 500;
        margin-bottom: 1em;
        color: var(--g444);
    }

    .empty {
        text-align: center;
        padding: 2em;
        color: var(--g666);
        font-style: italic;
    }

    .leaderboard {
        margin-bottom: 2em;
    }

    .leaderboardTable {
        width: 100%;
        border-collapse: collapse;
        background-color: var(--fff);
        border-radius: 8px;
        overflow: hidden;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .leaderboardTable th,
    .leaderboardTable td {
        padding: 0.75em 1em;
        text-align: left;
        border-bottom: 1px solid var(--eee);
    }

    .leaderboardTable th {
        background-color: var(--eee);
        font-weight: 500;
        font-size: 0.85em;
        text-transform: uppercase;
        color: var(--g666);
    }

    .leaderboardTable tr:last-child td {
        border-bottom: none;
    }

    .leaderboardTable tr:hover td {
        background-color: var(--eee);
    }

    .teamCell {
        display: flex;
        align-items: center;
        cursor: pointer;
    }

    .teamAvatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        margin-right: 0.5em;
    }

    .positive {
        color: var(--lime);
    }

    .negative {
        color: var(--pink);
    }

    .record {
        font-size: 0.9em;
    }

    .hindsightToggle {
        display: flex;
        align-items: center;
        background-color: var(--surface-2);
        padding: 0.75em 1.25em;
        border-radius: var(--radius-sm);
        border: 1px solid var(--border);
        color: var(--text);
        font-family: 'Oswald', sans-serif;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        cursor: pointer;
        font-size: 0.85em;
        font-weight: 600;
        transition: all 0.2s ease;
    }

    .hindsightToggle:hover {
        border-color: var(--cyan);
        box-shadow: var(--glow-cyan);
    }

    .hindsightToggle.active {
        background: linear-gradient(180deg, #e6a6ff, var(--purple-light));
        border-color: var(--purple-light);
        color: #1a0526;
    }

    /* Themed SMUI selects */
    :global(.tradeReview .mdc-select__selected-text) { color: var(--text); }
    :global(.tradeReview .mdc-select:not(.mdc-select--disabled) .mdc-floating-label) { color: var(--text-muted); }
    :global(.tradeReview .mdc-select__dropdown-icon) { fill: var(--purple-light); }
    :global(.tradeReview .mdc-notched-outline__leading),
    :global(.tradeReview .mdc-notched-outline__notch),
    :global(.tradeReview .mdc-notched-outline__trailing) { border-color: var(--border) !important; }
    :global(.tradeReview .mdc-select--focused .mdc-notched-outline__leading),
    :global(.tradeReview .mdc-select--focused .mdc-notched-outline__notch),
    :global(.tradeReview .mdc-select--focused .mdc-notched-outline__trailing) { border-color: var(--cyan) !important; }

    .hindsightInfo {
        background-color: rgba(156, 39, 176, 0.1);
        border: 1px solid var(--purple-light);
        border-radius: 8px;
        padding: 0.75em 1em;
        margin-bottom: 1.5em;
        font-size: 0.9em;
        color: var(--purple-light);
    }

    @media (max-width: 600px) {
        .filters {
            flex-direction: column;
            align-items: stretch;
        }

        .leaderboardTable th:nth-child(4),
        .leaderboardTable td:nth-child(4) {
            display: none;
        }

        .hindsightToggle {
            justify-content: center;
        }
    }
</style>

<div class="tradeReview" bind:this={el}>
    <h4>Trade Review</h4>

    <div class="filters">
        <Select variant="outlined" label="Manager" value={selectedManager?.toString() || 'all'} on:change={(e) => handleManagerChange(e.target.value)}>
            <Option value="all">All Managers</Option>
            {#each tradingManagers as manager}
                <Option value={manager.rosterId.toString()}>{getTeamName(manager.rosterId)}</Option>
            {/each}
        </Select>

        <Select variant="outlined" label="Season" value={selectedSeason?.toString() || 'all'} on:change={(e) => handleSeasonChange(e.target.value)}>
            <Option value="all">All Seasons</Option>
            {#each seasons as season}
                <Option value={season.toString()}>{season}</Option>
            {/each}
        </Select>

        <button
            class="hindsightToggle {showHindsight ? 'active' : ''}"
            onclick={() => showHindsight = !showHindsight}
        >
            {showHindsight ? '🔮 Hindsight ON' : '📊 Standard Mode'}
        </button>
    </div>

    {#if showHindsight}
        <div class="hindsightInfo">
            <strong>Hindsight Mode:</strong> Showing actual player values for resolved draft picks instead of estimated pick values at trade time.
        </div>
    {/if}

    {#if selectedManager && selectedManagerStats}
        <div class="summarySection">
            <div class="sectionTitle">Manager Summary</div>
            <div class="summaryGrid">
                <ManagerSummary stats={selectedManagerStats} {leagueTeamManagers} onSelectTrade={scrollToTrade} />
            </div>
        </div>
    {:else}
        <div class="leaderboard">
            <div class="sectionTitle">Trade Leaderboard</div>
            <table class="leaderboardTable">
                <thead>
                    <tr>
                        <th>Manager</th>
                        <th>Record</th>
                        <th>Win %</th>
                        <th>Net Value</th>
                    </tr>
                </thead>
                <tbody>
                    {#each tradingManagers as manager}
                        {@const team = leagueTeamManagers.teamManagersMap[Object.keys(leagueTeamManagers.teamManagersMap).sort((a, b) => b - a)[0]]?.[manager.rosterId]}
                        <tr onclick={() => handleManagerChange(manager.rosterId.toString())} style="cursor: pointer;">
                            <td>
                                <div class="teamCell">
                                    {#if team?.team?.avatar}
                                        <img class="teamAvatar" src={team.team.avatar} alt="{team.team.name}" />
                                    {/if}
                                    <span>{team?.team?.name || `Team ${manager.rosterId}`}</span>
                                </div>
                            </td>
                            <td class="record">
                                <span class="positive">{manager.wins}W</span> -
                                <span class="negative">{manager.losses}L</span> -
                                <span>{manager.draws}D</span>
                            </td>
                            <td>
                                {manager.totalTrades > 0 ? Math.round((manager.wins / manager.totalTrades) * 100) : 0}%
                            </td>
                            <td class="{manager.netValue >= 0 ? 'positive' : 'negative'}">
                                {manager.netValue >= 0 ? '+' : ''}{manager.netValue >= 1000 || manager.netValue <= -1000 ? (manager.netValue / 1000).toFixed(1) + 'k' : manager.netValue}
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    {/if}

    <div class="tradesSection">
        <div class="sectionTitle">
            {selectedManager ? 'Trades' : 'All Trades'}
            ({totalTrades})
        </div>

        {#if totalTrades > 0}
            <Pagination {perPage} total={totalTrades} bind:page={page} target={top} scroll={false} />

            {#each displayTrades as trade (trade.id)}
                <TradeCard {trade} {leagueTeamManagers} playersInfo={playersInfo.players} {showHindsight} />
            {/each}

            <Pagination {perPage} total={totalTrades} bind:page={page} target={top} scroll={true} />
        {:else}
            <div class="empty">
                {#if selectedManager || selectedSeason}
                    No trades found matching your filters
                {:else}
                    No trades have been made yet
                {/if}
            </div>
        {/if}
    </div>
</div>
