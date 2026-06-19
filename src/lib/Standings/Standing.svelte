<script>
    import { gotoManager } from '$lib/utils/helper';
    import { reveal, TIMING } from '$lib/utils/blitzFx';
  	import { Row, Cell } from '@smui/data-table';

    export let columnOrder, team, standing, leagueTeamManagers;
    // index = seed order (0-based); 0 is the real #1 seed. accent = hashed manager color.
    export let index = 0, accent = '#FFD24A';

    $: isTop = index === 0;
</script>

<style>
    .clickable {
        cursor: pointer;
    }

	.teamAvatar {
		vertical-align: middle;
		border-radius: 50%;
		height: 40px;
		margin-right: 15px;
		border: 0.25px solid var(--border);
	}

    :global(.contrastRow) {
        background-color: var(--f8f8f8);
    }

    .team {
        text-align: center;
        position: relative;
    }

    /* Crown sticker on the real #1 seed only. .blitz-sticker-pop bounces it in
       on reveal; reserve its space so the reveal causes no layout shift. */
    .crown {
        display: inline-block;
        width: 1.2em;
        margin-right: 4px;
        font-size: 1.1em;
        line-height: 1;
        vertical-align: middle;
    }

    /* Tier-1 hover glow in the manager's hashed accent color. */
    :global(tr.standingRow) {
        transition: box-shadow 0.18s ease, background-color 0.18s ease;
    }
    :global(tr.standingRow:hover) {
        box-shadow: inset 4px 0 0 0 var(--row-accent, transparent),
                    0 0 14px -2px var(--row-accent, transparent);
    }
</style>

<Row class="contrastRow standingRow" style="--row-accent: {accent};" use={[[reveal, { delay: index * TIMING.stagger }]]}>
    <Cell class="">
        <div class="clickable team" onclick={() => gotoManager({leagueTeamManagers, rosterID: standing.rosterID})}>
            {#if isTop}
                <span class="crown" use:reveal={{ effect: (n) => n.classList.add('blitz-sticker-pop') }} aria-label="Top seed" title="Top seed">👑</span>
            {/if}
            <img alt="team avatar" class="teamAvatar clickable" src="{team.avatar}" />
            <div>
                {team.name}
            </div>
        </div>
    </Cell>
    {#each columnOrder as column}
        <Cell class="center">{standing[column.field]}</Cell>
    {/each}
</Row>
