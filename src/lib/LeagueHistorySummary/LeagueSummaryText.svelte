<script>
    import { round } from '#lib/utils/helper';

    export let podiums;
    export let recordsData;
    export let transactionTotals;
    export let leagueTeamManagers;

    const generateSummary = () => {
        const yearsActive = podiums?.length || 0;
        const regularSeasonData = recordsData?.regularSeasonData;
        const leagueManagerRecords = regularSeasonData?.leagueManagerRecords || {};

        // Count unique managers
        const managerCount = Object.keys(leagueManagerRecords).length;

        // Get most championships
        const championCounts = {};
        for (const podium of podiums || []) {
            const managers = leagueTeamManagers?.teamManagersMap?.[podium.year]?.[podium.champion]?.managers || [];
            for (const mID of managers) {
                championCounts[mID] = (championCounts[mID] || 0) + 1;
            }
        }

        let topChampion = null;
        let maxChampionships = 0;
        for (const [mID, count] of Object.entries(championCounts)) {
            if (count > maxChampionships) {
                maxChampionships = count;
                topChampion = leagueTeamManagers?.users?.[mID]?.display_name || 'Unknown';
            }
        }

        // Total trades
        const allTime = transactionTotals?.allTime || {};
        const totalTrades = Math.round(
            Object.values(allTime).reduce((sum, t) => sum + (t.trade || 0), 0) / 2
        );

        // Total points scored
        const totalPoints = Object.values(leagueManagerRecords).reduce((sum, r) => sum + (r.fptsFor || 0), 0);

        // Build the summary
        const parts = [];

        if (yearsActive > 0) {
            parts.push(`This league has been running for ${yearsActive} season${yearsActive !== 1 ? 's' : ''}`);
        }

        if (managerCount > 0) {
            parts.push(`with ${managerCount} managers competing over the years`);
        }

        if (parts.length > 0) {
            parts[parts.length - 1] += '.';
        }

        if (topChampion && maxChampionships > 1) {
            parts.push(`${topChampion} leads the way with ${maxChampionships} championship${maxChampionships !== 1 ? 's' : ''}.`);
        } else if (topChampion && maxChampionships === 1 && yearsActive > 1) {
            parts.push(`No repeat champions yet - the competition is fierce.`);
        }

        if (totalPoints > 10000) {
            parts.push(`Over ${round(totalPoints)} total points have been scored.`);
        }

        if (totalTrades > 10) {
            parts.push(`${totalTrades} trades have shaped the league's history.`);
        }

        return parts.join(' ');
    };

    $: summaryText = generateSummary();
</script>

<style>
    .league-summary {
        font-size: 1.05em;
        line-height: 1.6;
        color: var(--g666);
        margin-bottom: 1.5em;
    }
</style>

{#if summaryText}
    <p class="league-summary">{summaryText}</p>
{/if}
