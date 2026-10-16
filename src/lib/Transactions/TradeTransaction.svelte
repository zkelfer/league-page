<script>
	import { gotoManager } from '#lib/utils/helper';
	import { getTeamFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';
	import TransactionMove from './TransactionMove.svelte';
	import { reveal } from '#lib/utils/blitzFx';

	export let transaction, players, leagueTeamManagers, blockbuster = false, revealDelay = 0;

	// One-shot: when the card reveals, spin the swap icon once. The reveal
	// action calls this effect a single time (it disconnects after firing) and
	// it's a hard no-op under reduced motion, so there's no idle loop.
	let spin = false;
	const onReveal = () => { spin = true; };
</script>

<style>
    .tradeTransaction {
        display: flex;
        position: relative;
        flex-direction: column;
        margin-bottom: 1em;
    }

    /* swap/trade indicator that spins once on reveal */
    .swapIcon {
        position: absolute;
        top: -10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2;
        font-size: 22px;
        color: var(--blueOne);
        background-color: var(--fff);
        border-radius: 50%;
        line-height: 1;
        padding: 2px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
    }
    /* one-shot spin — inline keyframe (not in static/blitz.css) */
    @keyframes tradeSwapSpin {
        from { transform: translateX(-50%) rotate(0deg); }
        to   { transform: translateX(-50%) rotate(360deg); }
    }
    .swapIcon.spin {
        animation: tradeSwapSpin 0.6s cubic-bezier(0.2, 1, 0.3, 1) 1 both;
    }
    @media (prefers-reduced-motion: reduce) {
        .swapIcon.spin { animation: none !important; }
    }

    /* BLOCKBUSTER stamp — slams in at an angle on reveal (.blitz-stamp) */
    .blockbusterStamp {
        position: absolute;
        top: 6px;
        right: 8px;
        z-index: 3;
        font-family: 'Anton', 'Oswald', sans-serif;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        font-size: 0.82em;
        color: var(--pink, #ff3cac);
        border: 2.5px solid var(--pink, #ff3cac);
        border-radius: 4px;
        padding: 0.12em 0.5em;
        background-color: rgba(255, 255, 255, 0.06);
        text-shadow: 0 0 6px rgba(255, 60, 172, 0.35);
        box-shadow: 0 0 8px rgba(255, 60, 172, 0.25);
        pointer-events: none;
        white-space: nowrap;
    }

    .name {
        position: relative;
        text-align: center;
    }

    .avatar {
        border-radius: 50%;
        height: 40px;
        width: 40px;
        border: 2px solid var(--blueOne);
        background-color: var(--fff);
    }

    .ownerName {
        display: inline-block;
        font-weight: normal;
        line-height: 1em;
        margin: 0.2em;
    }

    .currentOwner {
        font-style: italic;
        color: var(--aaa);
        font-size: 0.7em;
    }

    .clickable {
        cursor: pointer;
    }

    .date {
        color: var(--g999);
        font-style: italic;
        font-size: 0.7em;
        text-align: center;
        padding: 0.7em 0 1em;
        background-color: var(--fff);
        border-radius: 0 0 0 40px;
        border-left: 2px solid var(--blueOne);
        border-right: 1px solid var(--ddd);
        margin-bottom: 3em;
    }

    table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        /*
            the height setting is ignored, but
            allows the holder class div to have
            a height of 100%
        */
        height: 1px;
    }

    tbody {
        background-color: var(--fff);
        border-top: 2px solid var(--blueOne);
        border-left: 2px solid var(--blueOne);
        border-right: 1px solid var(--ddd);
    }

    .holder {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        height: 100%;
    }

    @media (max-width: 420px) {
        .ownerName {
            font-size: 0.8em;
        }
    }
</style>

<div class="tradeTransaction" use:reveal={{ effect: onReveal, delay: revealDelay, threshold: 0.15 }}>
    <i class="swapIcon material-icons {spin ? 'spin' : ''}" aria-hidden="true">swap_horiz</i>
    {#if blockbuster}
        <span class="blockbusterStamp {spin ? 'blitz-stamp' : ''}">Blockbuster</span>
    {/if}
    <table>
        <thead>
            <tr>
                {#each transaction.rosters as owner}
                    <th class="name clickable" style="width: {1 / transaction.rosters.length * 100}%;" onclick={() => gotoManager({year: transaction.season, leagueTeamManagers, rosterID: owner})}>
                        <div class="holder">
                            <img class="avatar" src="{getTeamFromTeamManagers(leagueTeamManagers, owner, transaction.season).avatar}" alt="{getTeamFromTeamManagers(leagueTeamManagers, owner, transaction.season).name} avatar"/>
                            <span class="ownerName">
                                {getTeamFromTeamManagers(leagueTeamManagers, owner, transaction.season).name}
                                {#if getTeamFromTeamManagers(leagueTeamManagers, owner, transaction.season).name != getTeamFromTeamManagers(leagueTeamManagers, owner).name}
                                    <br />
                                    <span class="currentOwner">({getTeamFromTeamManagers(leagueTeamManagers, owner).name})</span>
                                {/if}
                            </span>
                        </div>
                    </th>
                {/each}
            </tr>
        </thead>
        <tbody>
            {#each transaction.moves as move}
                <TransactionMove {players} {move} type={transaction.type} {leagueTeamManagers} season={transaction.season} />
            {/each}
        </tbody>
    </table>
    <span class="date">
        {transaction.date}
    </span>
</div>
