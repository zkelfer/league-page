<script>
	import { goto } from "$app/navigation";
	import { getTeamData } from "#lib/utils/helperFunctions/universalFunctions";
	import { reveal, burst, screenShake } from "#lib/utils/blitzFx";

    export let playerOne, playerTwo, leagueTeamManagers;

    const users = Object.keys(leagueTeamManagers.users);

    $: usersOne = users.filter(u => u !== playerTwo);
    $: usersTwo = users.filter(u => u !== playerOne);

    const analyzeRivalry = (p1, p2) => {
        if(!p1 || !p2) {
            return;
        }
        goto(`/rivalry?player_one=${p1}&player_two=${p2}`, {noscroll: true,  keepfocus: true})
    }

    $: analyzeRivalry(playerOne, playerTwo)

    let selectorsEl;
    let clashing = false;

    // One-shot LOUD clash: the two crests slam toward center (CSS transform via
    // the .clashing class), a spark burst() fires at the center, and a medium
    // screenShake() lands. burst/screenShake are reduced-motion-gated inside
    // blitzFx, and the ONLY callers are the reveal effect callback below and the
    // header click — reveal's effect is itself gated (no-op under reduced motion),
    // so the clash never fires when motion is reduced.
    const fireClash = () => {
        if(!playerOne || !playerTwo || !selectorsEl) return; // real matchup only
        clashing = false;
        requestAnimationFrame(() => {            // restart the CSS transition
            clashing = true;
            const r = selectorsEl.getBoundingClientRect();
            const x = (r.left + r.width / 2) / window.innerWidth;
            const y = (r.top + r.height / 2) / window.innerHeight;
            burst({ x, y, count: 70 });
            screenShake('medium');
            setTimeout(() => { clashing = false; }, 600);
        });
    };
</script>

<style>
    .selectors {
        display: flex;
        justify-content: space-evenly;
        align-items: center;
        max-width: 900px;
        margin: 3em auto 2em;
    }
    .manager {
        text-align: center;
    }
    .vs {
        display: inline-block;
        margin: 1em 0;
    }
    .vsButton {
        font: inherit;
        color: inherit;
        background: transparent;
        border: none;
        padding: 0.1em 0.4em;
        cursor: pointer;
        border-radius: 6px;
        transition: transform 0.15s ease, color 0.15s ease;
    }
    .vsButton:hover {
        color: var(--orange, #FF8A00);
        transform: scale(1.15);
    }
    /* LOUD clash: crests slam toward center then settle. Disabled under
       reduced motion (the JS clash never fires, and these are transitions). */
    .selectors.clashing .avatarLeft {
        transform: translate(40%, -50%) scale(1.18);
        filter: drop-shadow(0 0 10px var(--barChartOne));
    }
    .selectors.clashing .avatarRight {
        transform: translate(-40%, -50%) scale(1.18);
        filter: drop-shadow(0 0 10px var(--barChartSix));
    }
    @media (prefers-reduced-motion: reduce) {
        .avatar { transition: none; }
        .selectors.clashing .avatarLeft,
        .selectors.clashing .avatarRight { transform: translate(0%, -50%); filter: none; }
    }
    .container {
        display: inline-block;
        position: relative;
    }
    .selectInput {
        padding: 0.5em 2em;
        font-size: 1.2em;
        border-radius: 6px;
        background-color: var(--fff);
        appearance: none !important;
        -webkit-appearance: none !important;
        -moz-appearance: none !important;
        background-image: url(/dropdown.png);
        background-repeat: no-repeat;
        text-align: center;
        color: var(--g000);
    }
    .left {
        border: 1px solid var(--barChartOne);
        background-position: 100%;
    }
    select.left:focus {
        outline: none;
        border: 3px solid var(--barChartOne);
    }
    .right {
        border: 1px solid var(--barChartSix);
        background-position: 0%;
    }
    select.right:focus {
        outline: none;
        border: 3px solid var(--barChartSix);
    }
    select option {
        text-align: left;
    }
    .avatar {
        width: 60px;
        height: 60px;
        border-radius: 50%;
        border: 2px solid;
        position: absolute;
        transform: translate(0%, -50%);
        top: 50%;
        background-color: var(--fff);
        transition: transform 0.42s cubic-bezier(0.2, 1.4, 0.4, 1),
                    filter 0.42s ease;
    }
    .avatarLeft {
        border-color: var(--barChartOne);
        border-right: none;
        left: -18%
    }
    .avatarRight {
        border-color: var(--barChartSix);
        border-left: none;
        right: -18%
    }
    @media (max-width: 650px) {
        label {
            font-size: 1.3em;
        }
        .selectInput {
            padding: 0.3em 1.9em;
            font-size: 1em;
        }
        .avatar {
            width: 40px;
            height: 40px;
        }
        .avatarLeft {
            left: -12%
        }
        .avatarRight {
            right: -12%
        }
    }
    @media (max-width: 530px) {
        .selectors {
            flex-direction: column;
        }
        .avatarRight {
            border-right: none;
            left: -12%
        }
        .right {
            background-position: 100%;
        }
    }
</style>

<div class="selectors" class:clashing bind:this={selectorsEl} use:reveal={{ effect: fireClash }}>
    <!-- manager 1 -->
    <div class="manager">
        <div class="container">
            <select class="selectInput left" id="managerOne" name="managerOne" bind:value={playerOne}>
                <option value={null}>Select a manager</option>
                {#each usersOne as user}
                    <option value={user}>{leagueTeamManagers.users[user].display_name}</option>
                {/each}
            </select>
            {#if playerOne}
                <img class="avatar avatarLeft" src="{getTeamData(leagueTeamManagers.users, playerOne).avatar}"  alt="manager one avatar"/>
            {/if}
        </div>
    </div>
    <!-- vs (click to re-fire the clash) -->
    {#if playerOne && playerTwo}
        <button type="button" class="vs vsButton" on:click={fireClash} title="Replay clash" aria-label="Replay rivalry clash">vs</button>
    {:else}
        <span class="vs">vs</span>
    {/if}
    <!-- manager 2 -->
    <div class="manager">
        <div class="container">
            <select class="selectInput right" id="managerOne" name="managerOne" bind:value={playerTwo}>
                <option value={null}>Select a manager</option>
                {#each usersTwo as user}
                    <option value={user}>{leagueTeamManagers.users[user].display_name}</option>
                {/each}
            </select>
            {#if playerTwo}
                <img class="avatar avatarRight" src="{getTeamData(leagueTeamManagers.users, playerTwo).avatar}"  alt="manager two avatar"/>
            {/if}
        </div>
    </div>
</div>