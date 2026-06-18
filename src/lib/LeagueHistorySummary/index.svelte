<script>
    import LinearProgress from '@smui/linear-progress';
    import { getLeagueRecords, getAwards, getLeagueTransactions, getLeagueTeamManagers, waitForAll } from '$lib/utils/helper';

    import HallOfChampions from './HallOfChampions.svelte';
    import AllTimeLeaders from './AllTimeLeaders.svelte';
    import LeagueRecordHighlights from './LeagueRecordHighlights.svelte';
    import TradeActivity from './TradeActivity.svelte';
    import LeagueSummaryText from './LeagueSummaryText.svelte';

    // Fetch all required data
    const recordsData = getLeagueRecords();
    const podiumsData = getAwards();
    const transactionsData = getLeagueTransactions();
    const leagueTeamManagersData = getLeagueTeamManagers();
</script>

<style>
    .league-history-summary {
        margin: 1em 0 2em;
    }

    .loading {
        text-align: center;
        padding: 2em;
        color: var(--g999);
    }

    .error {
        color: var(--pink);
        text-align: center;
        padding: 1em;
    }
</style>

<div class="league-history-summary">
    {#await waitForAll(recordsData, podiumsData, transactionsData, leagueTeamManagersData)}
        <div class="loading">
            <p>Loading league history...</p>
            <LinearProgress indeterminate />
        </div>
    {:then [records, podiums, transactions, leagueTeamManagers]}
        <LeagueSummaryText
            {podiums}
            recordsData={records}
            transactionTotals={transactions.totals}
            {leagueTeamManagers}
        />

        {#if podiums && podiums.length > 0}
            <HallOfChampions {podiums} {leagueTeamManagers} />
        {/if}

        {#if records?.regularSeasonData}
            <AllTimeLeaders recordsData={records} {leagueTeamManagers} />
            <LeagueRecordHighlights recordsData={records} {leagueTeamManagers} />
        {/if}

        {#if transactions?.totals}
            <TradeActivity transactionTotals={transactions.totals} {leagueTeamManagers} />
        {/if}
    {:catch error}
        <div class="error">
            <p>Error loading league history: {error.message}</p>
        </div>
    {/await}
</div>
