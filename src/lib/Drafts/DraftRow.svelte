<script>
  	import { getTeamNameFromTeamManagers } from '$lib/utils/helperFunctions/universalFunctions';
    import {Row, Cell } from '@smui/data-table';
    export let draftRow, draftType, row, reversalRound, previous=false, players, year, leagueTeamManagers;
</script>

<style>
    :global(.draftCell) {
        position: relative;
    }

    :global(.changedHands) {
        background-color: var(--draftSwapped);
    }

    .draftPos {
        position: absolute;
        top: 0.3em;
        left: 0.6em;
        font-style: italic;
        color: var(--g999);
    }

    .draftPosPrev {
        position: absolute;
        top: 0.2em;
        left: 0.6em;
        right: 0.3em;
        font-style: italic;
        color: var(--text-muted);
    }

    .newOwner {
        font-style: italic;
        color: var(--text-muted);
        text-align: center;
        white-space: break-spaces;
        line-height: 1.2em;
    }

	/* Position-coded pick cells: a dark tint of the position color (so text
	   stays readable) + a bold inset left stripe in the full position color. */
	:global(.draftCell.changedHands) {
		transition: filter 0.12s ease;
	}
	:global(.draftCell.changedHands:hover) {
		filter: brightness(1.18);
	}

	:global(.prevQB) {
		background-color: color-mix(in srgb, var(--QB) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--QB);
	}
	:global(.prevWR) {
		background-color: color-mix(in srgb, var(--WR) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--WR);
	}
	:global(.prevRB) {
		background-color: color-mix(in srgb, var(--RB) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--RB);
	}
	:global(.prevTE) {
		background-color: color-mix(in srgb, var(--TE) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--TE);
	}
	:global(.prevK) {
		background-color: color-mix(in srgb, var(--K) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--K);
	}
	:global(.prevDEF) {
		background-color: color-mix(in srgb, var(--DEF) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--DEF);
	}
    :global(.prevCB) {
		background-color: color-mix(in srgb, var(--DB) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--DB);
    }
    :global(.prevSS) {
		background-color: color-mix(in srgb, var(--DB) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--DB);
    }
    :global(.prevFS) {
		background-color: color-mix(in srgb, var(--DB) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--DB);
    }
    :global(.prevDE) {
		background-color: color-mix(in srgb, var(--DL) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--DL);
    }
    :global(.prevDL) {
		background-color: color-mix(in srgb, var(--DL) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--DL);
    }
    :global(.prevLB) {
		background-color: color-mix(in srgb, var(--LB) 22%, var(--surface));
		box-shadow: inset 4px 0 0 0 var(--LB);
    }

	.playerAvatar {
		display: inline-block;
        position: absolute;
        transform: translate(-50%, -50%);
        left: 50%;
        top: 45%;
		height: 25px;
		width: 25px;
		background-position: center;
		border-radius: 100%;
		background-repeat: no-repeat;
		background-size: auto 25px;
	}

    .name {
        display: block;
        width: 100%;
        text-align: center;
        position: absolute;
        left: 0;
        white-space: break-spaces;
        line-height: 1em;
        bottom: 0.5em;
        color: var(--text);
        font-weight: 600;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);
    }

    .draftPosPrev {
        font-weight: 600;
        color: var(--g111);
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.7);
    }
</style>

<Row>
    {#each draftRow as draftCol, col}
        {#if !previous || draftCol}
            <Cell class="draftCell{draftCol ? ' changedHands' : ''}{previous ? ` prev${players[draftCol.player].pos}` : ''}">
                <span class="draftPos{previous ? "Prev" : ""}">
                    {#if draftType == "auction" && previous}
                        ${draftCol.amount}
                    {:else if draftType == "snake" && !reversalRound}
                        {row}.{row % 2 == 0 ? draftRow.length - col : col + 1}{draftCol?.newOwner ? ` ${getTeamNameFromTeamManagers(leagueTeamManagers, draftCol.newOwner, year)}` : ''}
                    {:else if draftType == "snake" && reversalRound}
                        {#if (row < reversalRound && row % 2 == 0) || (row >= reversalRound && row % 2 == 1)}
                            {row}.{draftRow.length - col}
                        {:else}
                            {row}.{col + 1}
                        {/if}
                        {draftCol?.newOwner ? ` ${getTeamNameFromTeamManagers(leagueTeamManagers, draftCol.newOwner, year)}` : ''}
                    {:else}
                        {#if !reversalRound || row < reversalRound}
                            {row}.{col+1}{draftCol?.newOwner ? ` ${getTeamNameFromTeamManagers(leagueTeamManagers, draftCol.newOwner, year)}` : ''}
                        {:else}
                            {row}.{draftRow.length - col}{draftCol?.newOwner ? ` ${getTeamNameFromTeamManagers(leagueTeamManagers, draftCol.newOwner, year)}` : ''}
                        {/if}
                    {/if}
                </span>
                {#if draftCol && !previous}
                    <div class="newOwner">{getTeamNameFromTeamManagers(leagueTeamManagers, draftCol)}</div>
                {/if}
                {#if previous}
                    <div class="playerAvatar" style="{players[draftCol.player].pos == "DEF" ? `background-image: url(https://sleepercdn.com/images/team_logos/nfl/${draftCol.player.toLowerCase()}.png)` : `background-image: url(https://sleepercdn.com/content/nfl/players/thumb/${draftCol.player}.jpg), url(https://sleepercdn.com/images/v2/icons/player_default.webp)`}" />
                    <br />
                    <div class="name">{`${players[draftCol.player].fn} ${players[draftCol.player].ln}`}{players[draftCol.player].pos == "DEF" ? "" : ` (${players[draftCol.player].t})`}</div>
                {/if}
            </Cell>
        {/if}
    {/each}
</Row>