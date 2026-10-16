<script>
	import { DraftAnalytics } from '#lib/components';

    export let data;
    const { previousDraftsData, leagueTeamManagersData, playersData, playerValuesData } = data;
</script>

<style>
    #main {
        position: relative;
        z-index: 1;
    }
</style>

<div id="main">
	<DraftAnalytics {previousDraftsData} {leagueTeamManagersData} {playersData} {playerValuesData} />
</div>
