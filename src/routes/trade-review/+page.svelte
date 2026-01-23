<script>
    import LinearProgress from '@smui/linear-progress';
    import TradeReview from '$lib/TradeReview/index.svelte';
    import { waitForAll } from '$lib/utils/helper';

    export let data;
    const { transactionsData, playersData, leagueTeamManagersData, draftsData, playerValuesData, selectedManager, selectedSeason } = data;
</script>

<style>
    #main {
        position: relative;
        z-index: 1;
        display: block;
        margin: 30px auto;
        width: 95%;
        max-width: 1000px;
        overflow-y: hidden;
    }

    .loading {
        display: block;
        position: relative;
        z-index: 1;
        width: 85%;
        max-width: 500px;
        margin: 80px auto;
    }

    .error {
        text-align: center;
        color: var(--red);
        padding: 2em;
    }
</style>

<div id="main">
    {#await waitForAll(transactionsData, playersData, leagueTeamManagersData, draftsData, playerValuesData)}
        <div class="loading">
            <p>Loading trade analysis...</p>
            <LinearProgress indeterminate />
        </div>
    {:then [transactionsInfo, playersInfo, leagueTeamManagers, drafts, playerValuesInfo]}
        <TradeReview
            transactions={transactionsInfo.transactions}
            {playersInfo}
            playerValues={playerValuesInfo.values}
            {drafts}
            {leagueTeamManagers}
            {selectedManager}
            {selectedSeason}
        />
    {:catch error}
        <p class="error">Something went wrong: {error.message}</p>
    {/await}
</div>
