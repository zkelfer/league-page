<script>
    import LinearProgress from '@smui/linear-progress';
    import { dues, leagueName } from '$lib/utils/helper';

    export let data;
    const leagueDataPromise = data.leagueDataPromise;

    // Section refs for table of contents navigation
    let overview, rosterScoring, trading, waivers, rookieDraft, regularSeason;
    let playoffsPayouts, tankingPolicy, poopBowl, collusion, leavingLeague, governance;

    const goToSection = (section) => {
        const top = section.getBoundingClientRect().top + window.pageYOffset;
        window.scrollTo({left: 0, top, behavior: 'smooth'});
    }

    // Helper to format roster positions
    const formatRosterPositions = (positions) => {
        if (!positions) return [];
        const counts = {};
        positions.forEach(pos => {
            if (pos !== 'BN') {
                counts[pos] = (counts[pos] || 0) + 1;
            }
        });

        // Format position names
        const formatPosition = (pos) => {
            if (pos === 'SUPER_FLEX') return 'Super Flex (QB/WR/RB/TE)';
            if (pos === 'FLEX') return 'Flex (WR/RB/TE)';
            if (pos === 'REC_FLEX') return 'Rec Flex (WR/TE)';
            return pos;
        };

        return Object.entries(counts).map(([pos, count]) =>
            count > 1 ? `${count}x ${formatPosition(pos)}` : formatPosition(pos)
        );
    };

    // Helper to get scoring type
    const getScoringType = (scoringSettings) => {
        if (!scoringSettings) return 'Unknown';
        const rec = scoringSettings.rec;
        let base = '';
        if (rec === 1) base = 'PPR';
        else if (rec === 0.5) base = 'Half PPR';
        else if (rec === 0) base = 'Standard';
        else base = `${rec} PPR`;

        return `${base} + 0.5 per First Down`;
    };

    // Helper to count bench spots
    const countBenchSpots = (positions) => {
        if (!positions) return 0;
        return positions.filter(pos => pos === 'BN').length;
    };
</script>

<style>
    .constitution {
        position: relative;
        z-index: 1;
        width: 92%;
        max-width: 800px;
        margin: 8em auto 10em;
    }

    .loading {
        display: block;
        width: 85%;
        max-width: 500px;
        margin: 80px auto;
    }

    h1 {
        font-size: 2em;
        line-height: 1.2em;
        text-align: center;
        margin: 2em 0 1.5em;
    }

    h2 {
        font-size: 1.5em;
        line-height: 1.2em;
    }

    h3 {
        text-decoration: underline;
        font-size: 1.3em;
        line-height: 1.2em;
    }

    h4 {
        text-decoration: underline;
        margin-left: 2em;
        font-size: 1.2em;
        line-height: 1.2em;
    }

    .subBlock {
        margin-left: 2.4em;
    }

    .sectionHeading {
        margin: 4em 0 1.5em;
    }

    .subSectionHeading {
        margin: 1.5em 0 1.5em;
    }

    .underscore {
        text-decoration: underline;
    }

    .noUnderscore {
        text-decoration: none;
    }

    .clickable {
        cursor: pointer;
    }

    .clickable:hover {
        color: var(--cyan);
    }

    p {
        color: var(--text-muted);
    }

    ul, ol {
        color: var(--text-muted);
    }

    li {
        margin-bottom: 0.5em;
    }

    .highlight {
        font-weight: bold;
        color: var(--g555);
    }

    .payout-table {
        margin: 1em 0;
    }

    .payout-table td {
        padding: 0.3em 1em 0.3em 0;
    }

    .penalty-table td {
        padding: 0.3em 1em 0.3em 0;
    }

    .roster-info {
        background: var(--surface-2);
        padding: 1em;
        border-radius: 8px;
        margin: 1em 0;
    }

    .roster-info p {
        margin: 0.5em 0;
    }
</style>

<div class="constitution">
    {#await leagueDataPromise}
        <div class="loading">
            <p>Loading league constitution...</p>
            <br />
            <LinearProgress indeterminate />
        </div>
    {:then leagueData}
        <h1 class="noUnderscore">{leagueName.toUpperCase()} CONSTITUTION</h1>

        <h2 class="noUnderscore">TABLE OF CONTENTS</h2>

        <h3 class="noUnderscore clickable" on:click={() => goToSection(overview)}>Section 1: League Overview</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(rosterScoring)}>Section 2: Roster & Scoring</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(trading)}>Section 3: Trading Rules</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(waivers)}>Section 4: Waivers</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(rookieDraft)}>Section 5: Rookie Draft</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(regularSeason)}>Section 6: Regular Season</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(playoffsPayouts)}>Section 7: Playoffs & Payouts</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(tankingPolicy)}>Section 8: Tanking Policy</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(poopBowl)}>Section 9: Poop Bowl</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(collusion)}>Section 10: Collusion Policy</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(leavingLeague)}>Section 11: Leaving the League</h3>
        <h3 class="noUnderscore clickable" on:click={() => goToSection(governance)}>Section 12: Governance</h3>

        <hr />

        <!-- Section 1: League Overview -->
        <h2 class="sectionHeading" bind:this={overview}>Section 1: League Overview</h2>

        <div class="roster-info">
            <p><span class="highlight">League Name:</span> {leagueName}</p>
            <p><span class="highlight">Number of Teams:</span> {leagueData.total_rosters}</p>
            <p><span class="highlight">Scoring Format:</span> {getScoringType(leagueData.scoring_settings)}</p>
            <p><span class="highlight">League Type:</span> Dynasty</p>
        </div>

        <!-- Section 2: Roster & Scoring -->
        <h2 class="sectionHeading" bind:this={rosterScoring}>Section 2: Roster & Scoring</h2>

        <h3 class="subSectionHeading">2.1 Roster Positions</h3>

        <p class="underscore">Starting Lineup:</p>
        <ul>
            {#each formatRosterPositions(leagueData.roster_positions) as position}
                <li>{position}</li>
            {/each}
        </ul>

        <p><span class="highlight">Bench Spots:</span> {countBenchSpots(leagueData.roster_positions)}</p>

        <h3 class="subSectionHeading">2.2 Taxi Squad</h3>
        <p>Each team has <span class="highlight">5 taxi squad spots</span>. Taxi squad eligibility:</p>
        <ul>
            <li>Players with <span class="highlight">3 or fewer years of NFL experience</span></li>
            <li>Players can be moved to/from the taxi squad throughout the NFL season</li>
            <li>Taxi squad players do not count against your active roster limit</li>
        </ul>

        <h3 class="subSectionHeading">2.3 Auto Sub</h3>
        <p>The league has <span class="highlight">Auto Sub</span> enabled:</p>
        <ul>
            <li>You can designate <span class="highlight">1 backup player</span> for any starter marked as "Questionable"</li>
            <li>If the starter is ruled OUT before their game, the backup automatically swaps into your lineup</li>
            <li>This helps protect against late injury scratches</li>
        </ul>

        <h3 class="subSectionHeading">2.4 Scoring</h3>
        <p>This league uses <span class="highlight">{getScoringType(leagueData.scoring_settings)}</span> scoring. Full scoring breakdown is available in the Sleeper app.</p>

        <!-- Section 3: Trading -->
        <h2 class="sectionHeading" bind:this={trading}>Section 3: Trading Rules</h2>

        <h3 class="subSectionHeading">3.1 Trade Deadline</h3>
        <p>Trade deadline is <span class="highlight">Week {leagueData.settings.trade_deadline || 'N/A'}</span> of the NFL season. All trades must be finalized by the end of the last game of Week 13 (Monday Night Football).</p>

        <h3 class="subSectionHeading">3.2 Future Picks</h3>
        <p>Managers can trade draft picks up to <span class="highlight">2 years out</span>.</p>

        <h3 class="subSectionHeading">3.3 Trade Processing</h3>
        <p>Trades process according to league settings in Sleeper.</p>

        <h3 class="subSectionHeading">3.4 Rescinding Trades</h3>
        <p>A trade may be rescinded if:</p>
        <ul>
            <li>One party <span class="highlight">quickly requests</span> the trade be reversed (e.g., accidental acceptance, miscommunication)</li>
            <li>There was an obvious <span class="highlight">accident or mistake</span> in the trade</li>
        </ul>
        <p>Commissioner discretion or a league vote may be required if there is any dispute about whether a rescission is valid.</p>

        <!-- Section 4: Waivers -->
        <h2 class="sectionHeading" bind:this={waivers}>Section 4: Waivers</h2>

        <h3 class="subSectionHeading">4.1 FAAB Budget</h3>
        <p>Each team receives <span class="highlight">${leagueData.settings.waiver_budget}</span> FAAB budget per season.</p>

        <h3 class="subSectionHeading">4.2 Waiver Timing</h3>
        <p><span class="highlight">No waivers until after the rookie draft.</span> The league doesn't restart until after the Super Bowl.</p>

        <!-- Section 5: Rookie Draft -->
        <h2 class="sectionHeading" bind:this={rookieDraft}>Section 5: Rookie Draft</h2>

        <h3 class="subSectionHeading">5.1 Draft Format</h3>
        <p>The rookie draft consists of <span class="highlight">4 rounds</span> in a <span class="highlight">standard (non-snake)</span> format.</p>

        <h3 class="subSectionHeading">5.2 Draft Timing</h3>
        <p>The rookie draft takes place <span class="highlight">after the NFL Draft</span>.</p>

        <h3 class="subSectionHeading">5.3 Pick Timer</h3>
        <p>Each manager has <span class="highlight">24 hours per pick</span>.</p>

        <h3 class="subSectionHeading">5.4 Draft Order</h3>
        <p>Draft order is based on the previous season's results:</p>
        <ul>
            <li><span class="highlight">Non-playoff teams:</span> Draft order based on regular season standings (worst to best)</li>
            <li><span class="highlight">Playoff teams:</span> Draft order based on final playoff placement (champion picks last)</li>
        </ul>

        <!-- Section 6: Regular Season -->
        <h2 class="sectionHeading" bind:this={regularSeason}>Section 6: Regular Season</h2>

        <h3 class="subSectionHeading">6.1 Weekly High Score</h3>
        <p>The highest scoring team each week wins <span class="highlight">$30</span>.</p>

        <h3 class="subSectionHeading">6.2 Shotgun + Forecast Requirement</h3>
        <p>The <span class="highlight">lowest scoring team</span> each week must submit a "Shotgun + Forecast" video to the Facebook group by the start of Sunday games.</p>
        <p>See Section 8 for penalties for late/missing videos.</p>

        <!-- Section 7: Playoffs & Payouts -->
        <h2 class="sectionHeading" bind:this={playoffsPayouts}>Section 7: Playoffs & Payouts</h2>

        <h3 class="subSectionHeading">7.1 Playoff Structure</h3>
        <p><span class="highlight">Playoff Teams:</span> {leagueData.settings.playoff_teams}</p>
        <p><span class="highlight">Playoffs Begin:</span> Week {leagueData.settings.playoff_week_start}</p>

        <h3 class="subSectionHeading">7.2 League Dues</h3>
        <p>League dues are <span class="highlight">${dues}</span> per person per season.</p>

        <h3 class="subSectionHeading">7.3 Payout Structure</h3>
        <table class="payout-table">
            <tbody>
                <tr><td><span class="highlight">1st Place:</span></td><td>$500</td></tr>
                <tr><td><span class="highlight">2nd Place:</span></td><td>$240</td></tr>
                <tr><td><span class="highlight">3rd Place:</span></td><td>$125</td></tr>
                <tr><td><span class="highlight">Regular Season High Points:</span></td><td>$215</td></tr>
                <tr><td><span class="highlight">Weekly High Score:</span></td><td>$30/week</td></tr>
            </tbody>
        </table>

        <!-- Section 8: Tanking Policy -->
        <h2 class="sectionHeading" bind:this={tankingPolicy}>Section 8: Tanking Policy</h2>

        <h3 class="subSectionHeading">8.1 No Tanking</h3>
        <p><span class="highlight">Tanking is not allowed.</span> All managers must field competitive lineups each week.</p>

        <h3 class="subSectionHeading">8.2 Shotgun + Forecast Enforcement</h3>
        <p>The lowest scoring team each week must submit their "Shotgun + Forecast" video to the FB group before Sunday games begin.</p>

        <h3 class="subSectionHeading">8.3 Late Video Penalties</h3>
        <p>Failure to submit video on time results in escalating penalties:</p>
        <table class="penalty-table">
            <tbody>
                <tr><td><span class="highlight">1st Offense:</span></td><td>$25 FAAB deduction</td></tr>
                <tr><td><span class="highlight">2nd Offense:</span></td><td>Lose 4th round draft pick</td></tr>
                <tr><td><span class="highlight">3rd Offense:</span></td><td>Lose 3rd round draft pick</td></tr>
                <tr><td><span class="highlight">Further Offenses:</span></td><td>Escalates each offense (2nd round, 1st round, etc.)</td></tr>
            </tbody>
        </table>

        <!-- Section 9: Poop Bowl -->
        <h2 class="sectionHeading" bind:this={poopBowl}>Section 9: Poop Bowl</h2>

        <h3 class="subSectionHeading">9.1 Last Place Punishment</h3>
        <p>The last place finisher must complete a punishment voted on annually by the league.</p>

        <h3 class="subSectionHeading">9.2 Historical Punishment Options</h3>
        <ol>
            <li><span class="highlight">Cold Soup Challenge:</span> 2 cold cans of soup eaten on video in 1 sitting</li>
            <li><span class="highlight">Beer Mile:</span> Complete a full beer mile</li>
            <li><span class="highlight">iHOP Marathon:</span> 12 hours in iHOP (each pancake eaten = 1 less hour)</li>
        </ol>

        <!-- Section 10: Collusion -->
        <h2 class="sectionHeading" bind:this={collusion}>Section 10: Collusion Policy</h2>

        <h3 class="subSectionHeading">10.1 Zero Tolerance</h3>
        <p>Collusion is strictly prohibited and will be dealt with severely.</p>

        <h3 class="subSectionHeading">10.2 Collusion Penalty</h3>
        <p><span class="highlight">Penalty:</span> Each team involved in collusion will have their <span class="highlight">1st round pick docked</span>. The pick is removed from the draft entirely (not given to another team).</p>

        <!-- Section 11: Leaving the League -->
        <h2 class="sectionHeading" bind:this={leavingLeague}>Section 11: Leaving the League</h2>

        <h3 class="subSectionHeading">11.1 Departure Rules</h3>
        <p>The same rules apply for inactive teams and managers who choose to leave:</p>

        <ul>
            <li>Must pay for <span class="highlight">each year they've traded a pick</span> (in full)</li>
            <li>Plus <span class="highlight">50% of league dues</span> up to 2 years out</li>
        </ul>

        <p>Example: If you traded your 2026 and 2027 1st round picks and want to leave after 2025, you owe full dues for 2026 and 2027, plus 50% of 2028 dues.</p>

        <!-- Section 12: Governance -->
        <h2 class="sectionHeading" bind:this={governance}>Section 12: Governance</h2>

        <h3 class="subSectionHeading">12.1 Rule Changes</h3>
        <p>Rule changes are decided by <span class="highlight">simple majority vote</span> (greater than 50% of managers).</p>

        <h3 class="subSectionHeading">12.2 Commissioner Powers</h3>
        <p>The commissioner has authority to:</p>
        <ul>
            <li>Make <span class="highlight">emergency rulings</span> when immediate decisions are needed</li>
            <li><span class="highlight">Overrule</span> in ties or edge cases</li>
            <li>Interpret rules when ambiguous situations arise</li>
        </ul>

        <h3 class="subSectionHeading">12.3 Dispute Resolution</h3>
        <p>For complex disputes, the league may consult <span class="highlight">Reddit Fantasy Court</span> (r/fantasyfootball) for impartial third-party opinions.</p>

    {:catch error}
        <p>Something went wrong loading league data: {error.message}</p>
    {/await}
</div>
