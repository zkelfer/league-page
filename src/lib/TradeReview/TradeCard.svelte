<script>
    import { gotoManager } from '$lib/utils/helper';
    import { getTeamFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
    import { getLoserGrade } from '$lib/utils/helperFunctions/tradeAnalysis';

    export let trade, leagueTeamManagers, playersInfo;

    const getGradeColor = (grade) => {
        switch (grade) {
            case 'A+':
            case 'A':
                return '#00ceb8';
            case 'B':
                return 'var(--blueOne)';
            case 'C':
                return 'var(--g666)';
            case 'D':
                return '#f5a623';
            case 'F':
                return '#c00';
            default:
                return 'var(--g666)';
        }
    };

    const formatValue = (value) => {
        if (value >= 1000) {
            return `${(value / 1000).toFixed(1)}k`;
        }
        return value.toString();
    };

    const getNumEnd = (num) => {
        switch (num) {
            case 1: return "st";
            case 2: return "nd";
            case 3: return "rd";
            default: return "th";
        }
    };

    const getAvatar = (pos, player) => {
        if (pos === 'DEF') {
            return `background-image: url(https://sleepercdn.com/images/team_logos/nfl/${player.toLowerCase()}.png)`;
        }
        return `background-image: url(https://sleepercdn.com/content/nfl/players/thumb/${player}.jpg), url(https://sleepercdn.com/images/v2/icons/player_default.webp)`;
    };
</script>

<style>
    .tradeCard {
        background-color: var(--fff);
        border-radius: 8px;
        margin-bottom: 1.5em;
        overflow: hidden;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    }

    .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 0.75em 1em;
        background-color: var(--eee);
        border-bottom: 1px solid var(--ddd);
    }

    .date {
        color: var(--g666);
        font-size: 0.85em;
    }

    .gradeBadge {
        padding: 0.25em 0.75em;
        border-radius: 4px;
        font-weight: bold;
        font-size: 0.9em;
        color: white;
    }

    .sides {
        display: flex;
        flex-wrap: wrap;
    }

    .side {
        flex: 1;
        min-width: 200px;
        padding: 1em;
        border-right: 1px solid var(--eee);
    }

    .side:last-child {
        border-right: none;
    }

    .sideHeader {
        display: flex;
        align-items: center;
        margin-bottom: 0.75em;
        cursor: pointer;
    }

    .avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        margin-right: 0.5em;
        border: 2px solid var(--blueOne);
    }

    .teamInfo {
        flex: 1;
    }

    .teamName {
        font-weight: 500;
        font-size: 0.95em;
    }

    .sideValue {
        font-size: 0.8em;
        color: var(--g666);
    }

    .winner {
        border-left: 3px solid #00ceb8;
        background-color: rgba(0, 200, 100, 0.05);
    }

    .loser {
        border-left: 3px solid #c00;
    }

    .draw {
        border-left: 3px solid var(--g666);
    }

    .sideGrade {
        padding: 0.2em 0.5em;
        border-radius: 3px;
        font-size: 0.75em;
        font-weight: bold;
        color: white;
    }

    .assets {
        display: flex;
        flex-direction: column;
        gap: 0.5em;
    }

    .asset {
        display: flex;
        align-items: center;
        padding: 0.5em;
        background-color: var(--eee);
        border-radius: 4px;
    }

    .assetAvatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        margin-right: 0.5em;
        background-size: cover;
        background-position: center top;
        background-repeat: no-repeat;
        border: 2px solid var(--aaa);
    }

    .assetInfo {
        flex: 1;
    }

    .assetName {
        font-size: 0.9em;
        font-weight: 500;
    }

    .assetMeta {
        font-size: 0.75em;
        color: var(--g666);
    }

    .assetValue {
        font-size: 0.85em;
        font-weight: 500;
        color: var(--g444);
    }

    .pickAsset {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        margin-right: 0.5em;
        border: 2px dashed var(--PICKSfade);
        background-color: var(--fff);
        font-weight: bold;
        font-size: 0.9em;
        color: var(--g444);
    }

    .pickAsset.early {
        border-color: #00ceb8;
        color: #00ceb8;
    }

    .pickAsset.mid {
        border-color: var(--blueOne);
        color: var(--blueOne);
    }

    .pickAsset.late {
        border-color: #f5a623;
        color: #f5a623;
    }

    .pickNum {
        font-size: 0.85em;
        color: var(--g666);
        font-weight: normal;
    }

    .pickAssetRow {
        border-bottom: none;
        padding-bottom: 0.25em;
        border-radius: 4px 4px 0 0;
    }

    .resolvedPlayerRow,
    .draftPending {
        background-color: var(--fff);
        border-top: 1px dashed var(--ddd);
        border-radius: 0 0 4px 4px;
        margin-top: -0.5em;
        padding-top: 0.4em;
        padding-left: 0.75em;
    }

    .resolvedArrow {
        color: var(--g666);
        font-size: 1.1em;
        margin-right: 0.4em;
        opacity: 0.6;
    }

    .resolvedName {
        color: #00ceb8;
    }

    .pendingIcon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        margin-right: 0.5em;
        border: 2px dashed var(--aaa);
        background-color: var(--eee);
        font-weight: bold;
        font-size: 1.2em;
        color: var(--g666);
    }

    .budgetAsset {
        border-color: var(--Budget);
    }

    @media (max-width: 600px) {
        .sides {
            flex-direction: column;
        }

        .side {
            border-right: none;
            border-bottom: 1px solid var(--eee);
        }

        .side:last-child {
            border-bottom: none;
        }
    }
</style>

<div class="tradeCard">
    <div class="header">
        <span class="date">{trade.date}</span>
        {#if trade.winner}
            <span class="gradeBadge" style="background-color: {getGradeColor(trade.grade)}">
                {trade.grade}
            </span>
        {:else}
            <span class="gradeBadge" style="background-color: var(--g666)">
                EVEN
            </span>
        {/if}
    </div>
    <div class="sides">
        {#each trade.sides as side}
            {@const teamInfo = getTeamFromTeamManagers(leagueTeamManagers, side.rosterId, trade.season)}
            {@const isWinner = trade.winner === side.rosterId}
            {@const isLoser = trade.loser === side.rosterId}
            {@const sideGrade = isWinner ? trade.grade : (isLoser ? getLoserGrade(trade.grade) : 'C')}
            <div class="side {isWinner ? 'winner' : ''} {isLoser ? 'loser' : ''} {!trade.winner ? 'draw' : ''}">
                <div class="sideHeader" onclick={() => gotoManager({year: trade.season, leagueTeamManagers, rosterID: side.rosterId})}>
                    <img class="avatar" src="{teamInfo.avatar}" alt="{teamInfo.name} avatar"/>
                    <div class="teamInfo">
                        <div class="teamName">{teamInfo.name}</div>
                        <div class="sideValue">
                            {formatValue(side.totalValue)} value
                            {#if isWinner}
                                <span style="color: #00ceb8">+{formatValue(trade.differential)}</span>
                            {:else if isLoser}
                                <span style="color: #c00">-{formatValue(trade.differential)}</span>
                            {/if}
                        </div>
                    </div>
                    <span class="sideGrade" style="background-color: {getGradeColor(sideGrade)}">
                        {sideGrade}
                    </span>
                </div>
                <div class="assets">
                    {#each side.assets as asset}
                        {#if asset.type === 'player'}
                            <div class="asset">
                                <div class="assetAvatar" style="{getAvatar(asset.position, asset.playerId)}; border-color: var(--{asset.position})"></div>
                                <div class="assetInfo">
                                    <div class="assetName">{asset.name}</div>
                                    <div class="assetMeta">{asset.position} - {asset.team}</div>
                                </div>
                                <div class="assetValue">{formatValue(asset.value)}</div>
                            </div>
                        {:else if asset.type === 'pick'}
                            {@const pickOwner = asset.originalOwner ? getTeamFromTeamManagers(leagueTeamManagers, asset.originalOwner, trade.season) : null}
                            <div class="asset pickAssetRow">
                                <div class="pickAsset {asset.tier || ''}">
                                    {asset.round}{getNumEnd(asset.round)}
                                </div>
                                <div class="assetInfo">
                                    <div class="assetName">
                                        {asset.season} {asset.tier ? asset.tier.charAt(0).toUpperCase() + asset.tier.slice(1) : ''} {asset.round}{getNumEnd(asset.round)}
                                        {#if asset.pickPosition}
                                            <span class="pickNum">({asset.round}.{asset.pickPosition.toString().padStart(2, '0')})</span>
                                        {/if}
                                    </div>
                                    <div class="assetMeta">
                                        {#if pickOwner}
                                            {pickOwner.name}'s pick
                                        {:else}
                                            {asset.isFuture ? 'Future pick' : 'Draft pick'}
                                        {/if}
                                    </div>
                                </div>
                                <div class="assetValue">{formatValue(asset.value)}</div>
                            </div>
                            <!-- Show resolved player or draft status -->
                            {#if asset.resolvedPlayer}
                                <div class="asset resolvedPlayerRow">
                                    <div class="resolvedArrow">&#8627;</div>
                                    <div class="assetAvatar" style="{getAvatar(asset.resolvedPlayer.position, asset.resolvedPlayer.playerId)}; border-color: var(--{asset.resolvedPlayer.position})"></div>
                                    <div class="assetInfo">
                                        <div class="assetName resolvedName">{asset.resolvedPlayer.name}</div>
                                        <div class="assetMeta">{asset.resolvedPlayer.position} - {asset.resolvedPlayer.team}</div>
                                    </div>
                                </div>
                            {:else}
                                <div class="asset draftPending">
                                    <div class="resolvedArrow">&#8627;</div>
                                    <div class="pendingIcon">?</div>
                                    <div class="assetInfo">
                                        <div class="assetMeta">Draft not complete</div>
                                    </div>
                                </div>
                            {/if}
                        {:else if asset.type === 'budget'}
                            <div class="asset">
                                <div class="pickAsset budgetAsset">$</div>
                                <div class="assetInfo">
                                    <div class="assetName">${asset.amount} FAAB</div>
                                </div>
                            </div>
                        {/if}
                    {/each}
                </div>
            </div>
        {/each}
    </div>
</div>
