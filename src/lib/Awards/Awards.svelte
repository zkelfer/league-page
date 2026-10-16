<script>
    import { gotoManager } from '#lib/utils/helper';
	import { getAvatarFromTeamManagers, getNestedTeamNamesFromTeamManagers, getTeamNameFromTeamManagers } from '#lib/utils/helperFunctions/universalFunctions';
	import { reveal, tilt, burst, confettiRain, screenShake, reducedMotion, BLITZ_COLORS } from '#lib/utils/blitzFx';

	export let podium, leagueTeamManagers;
	// reigning champ = most recent season's podium (set by +page.svelte). Only this
	// one gets the crowning sequence + the single allowed idle float loop.
	export let isReigning = false;
	// all-time championship count for THIS podium's champion (real data, from +page).
	export let championTitles = 1;

	const { year, champion, second, third, divisions, toilet } = podium;

	// Real runner-up name for the engraved plaque ("def. <runner-up>"). The awards
	// data has no scores, so we only show the matchup detail that truly exists.
	let runnerUpName = '';
	try {
		if(second != null) runnerUpName = getTeamNameFromTeamManagers(leagueTeamManagers, second, year);
	} catch (e) { runnerUpName = ''; }

	// star pips for a multi-title champion (one per title), capped for layout sanity.
	const titlePips = Array.from({ length: Math.min(Math.max(championTitles, 1), 6) });
	const multiTitle = championTitles > 1;

	// header node + champion trophy node (bound) for the crowning sequence.
	let headerEl;
	let champTrophyEl;

	// The crowning sequence — re-fireable. Runs on reveal (via use:reveal effect)
	// AND on click of the champion trophy. Hard-gated by reducedMotion().
	const crown = () => {
		if(reducedMotion()) return;
		// trophy rise-overshoot (re-trigger by removing + re-adding the class)
		if(champTrophyEl) {
			champTrophyEl.classList.remove('blitz-float', 'blitz-rise');
			// force reflow so the animation restarts on re-fire
			void champTrophyEl.offsetWidth;
			champTrophyEl.classList.add('blitz-rise');
			const onRiseEnd = () => {
				champTrophyEl.classList.remove('blitz-rise');
				// settle into the lone allowed idle loop (reigning champ only)
				champTrophyEl.classList.add('blitz-float');
				champTrophyEl.removeEventListener('animationend', onRiseEnd);
			};
			champTrophyEl.addEventListener('animationend', onRiseEnd);
		}
		// gold glint sweep across the Trophy Room section header
		if(headerEl) {
			headerEl.classList.remove('blitz-glint', 'reveal-shown');
			void headerEl.offsetWidth;
			headerEl.classList.add('blitz-glint', 'reveal-shown');
		}
		screenShake('medium');
		confettiRain({ colors: BLITZ_COLORS });
		// burst from the trophy's on-screen position
		let x = 0.5, y = 0.3;
		if(champTrophyEl) {
			const r = champTrophyEl.getBoundingClientRect();
			x = (r.left + r.width / 2) / window.innerWidth;
			y = (r.top + r.height / 2) / window.innerHeight;
		}
		burst({ x, y, colors: BLITZ_COLORS });
	};

	// reveal effect: only the reigning champion's podium triggers the crowning.
	const onReveal = (node) => {
		if(isReigning) crown();
	};
</script>

<style>
	* {
		color: var(--g555);
	}

	h3 {
		margin: 2.5em 0 1.5em;
	}

	.awards {
		display: block;
		position: relative;
		width: 100%;
		z-index: 1;
	}

	#podium {
		width: 600px;
		height: 500px;
		position: relative;
		margin: 10px auto 30px;
	}

	.podiumImage {
		position: absolute;
		bottom: 0;
		left: 0;
		width: 100%;
		height: auto;
		z-index: 3;
	}

	.champ {
		position: absolute;
		width: 20%;
		height: auto;
		transform: translate(-50%, -50%);
		border-radius: 100%;
		border: 1px solid var(--bbb);
		background-color: var(--fff);
	}

	.laurel {
		position: absolute;
		width: 33%;
		height: auto;
		transform: translate(-50%, -50%);
		bottom: 56.6%;
		left: 50%;
		pointer-events: none;
	}

	.first {
		bottom: 70%;
		left: 50%;
	}

	/* champion wrapper span carries the absolute placement that .champ used to
	   provide on the bare <img>; the inner trophy img then fills the wrapper. */
	.firstChampWrap {
		position: absolute;
		width: 20%;
		transform: translate(-50%, -50%);
		border-radius: 100%;
		display: block;
	}

	.firstChampWrap .champ {
		position: static;
		width: 100%;
		transform: none;
		display: block;
	}

	.reigningTag {
		font-size: 0.6em;
		color: var(--gold, #c79a1e);
		font-weight: 600;
		letter-spacing: 0.04em;
	}

	.second {
		bottom: 43%;
		left: 20%;
	}

	.third {
		bottom: 39%;
		left: 80%;
	}

	h3 {
		text-align: center;
	}

	.leaderBlock {
		position: relative;
		width: 80px;
		height: 119px;
		margin: 15px auto;
	}

	.divisions {
		display: flex;
		justify-content: space-around;
	}

	.divisionLeader {
		position: absolute;
		width: 70px;
		height: 70px;
		transform: translate(-50%, 0%);
		top: 0;
		left: 50%;
		border-radius: 100%;
		border: 1px solid var(--bbb);
		background-color: var(--fff);
		z-index: 3;
	}

	.medal {
		position: absolute;
		width: 40px;
		height: auto;
		transform: translate(-50%, 0%);
		bottom: 0;
		left: 50%;
		z-index: 2;
	}

	.toiletBowl {
		position: relative;
		width: 215px;
		height: 190px;
		margin: 10px auto;
	}

	.toiletWinner {
		position: absolute;
		width: 65px;
		height: 65px;
		transform: translate(-50%, 0%);
		top: 20px;
		left: 55%;
		border-radius: 100%;
		border: 1px solid var(--bbb);
		z-index: 3;
	}

	.toilet {
		position: absolute;
		width: 100%;
		height: auto;
		transform: translate(-50%, 0%);
		bottom: 0;
		left: 50%;
	}

	.label {
		white-space: nowrap;
		line-height: 1.1em;
		text-align: center;
		min-height: 34px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		position: absolute;
		transform: translate(-50%, -50%);
		padding: 6px 30px;
		background-color: var(--fff);
		border: 1px solid var(--bbb);
        box-shadow: 0px 3px 3px -2px var(--boxShadowOne), 0px 3px 4px 0px var(--boxShadowTwo), 0px 1px 8px 0px var(--boxShadowThree);
	}

	.firstLabel {
		bottom: 60%;
		left: 50%;
	}

	.secondLabel {
		bottom: 40%;
		left: 20%;
	}

	.thirdLabel {
		bottom: 36%;
		left: 80%;
	}

	.genLabel {
		white-space: nowrap;
		line-height: 1.1em;
		min-height: 34px;
		display: inline-flex;
		flex-direction: column;
		justify-content: center;
		text-align: center;
		margin: 15px auto 20px;
		padding: 6px 30px;
		background-color: var(--fff);
		border: 1px solid var(--bbb);
		box-shadow: 0px 3px 3px -2px var(--boxShadowOne), 0px 3px 4px 0px var(--boxShadowTwo), 0px 1px 8px 0px var(--boxShadowThree);
	}

	.division {
		text-align: center;
	}

	.toiletParent {
		width: 100%;
		text-align: center;
		padding: 25px 0 40px;
		margin-top: 30px;
		box-shadow: 0 12px 9px -12px rgba(0,0,0,0.4);
	}

	.banner {
		display: block;
		width: 65%;
		max-width: 450px;
		margin: 20px auto 0;
	}

	.toilet-banner {
		display: block;
		width: 50%;
		max-width: 350px;
		margin: 20px auto 0;
	}

	.clickable {
		cursor: pointer;
	}

	/* ---- Blitz: trophy card wrapper (tilt target, reserves layout) ---- */
	.trophyCard {
		position: relative;
		transform-style: preserve-3d;
	}

	/* champion trophy gets a gold glow that scales with title count */
	.champGlow {
		filter:
			drop-shadow(0 0 6px rgba(255, 210, 74, calc(0.35 + var(--title-intensity, 0) * 0.12)))
			drop-shadow(0 0 14px rgba(255, 138, 0, calc(0.18 + var(--title-intensity, 0) * 0.1)));
	}

	/* reigning champ trophy floats (the ONE allowed idle loop); the .blitz-float
	   class is added in JS after the crowning rise settles. */

	/* ---- Multi-title star pips ---- */
	.titlePips {
		position: absolute;
		left: 50%;
		bottom: 78%;
		transform: translateX(-50%);
		display: flex;
		gap: 2px;
		z-index: 4;
		pointer-events: none;
		white-space: nowrap;
		font-size: 0.9em;
		line-height: 1;
		filter: drop-shadow(0 1px 1px rgba(0,0,0,0.4));
	}

	/* ---- Engraved plaque (slides up on champion hover) ---- */
	.plaqueAnchor {
		position: absolute;
		bottom: 64%;
		left: 50%;
		transform: translateX(-50%);
		width: max-content;
		max-width: 90vw;
		overflow: hidden;
		z-index: 4;
		pointer-events: none;
		/* reserve space so reveal/hover never shifts layout */
		height: 26px;
	}

	.plaque {
		display: inline-block;
		font-size: 0.72em;
		line-height: 1.6;
		padding: 2px 12px;
		border-radius: 4px;
		background: var(--fff);
		border: 1px solid var(--bbb);
		box-shadow: 0px 2px 3px -1px var(--boxShadowOne);
		white-space: nowrap;
		transform: translateY(120%);
		opacity: 0;
		transition: transform 0.32s cubic-bezier(0.2, 1, 0.3, 1), opacity 0.32s ease;
	}

	.firstChampWrap:hover .plaque,
	.firstChampWrap:focus-within .plaque {
		transform: translateY(0);
		opacity: 1;
	}

	/* ---- Toilet / last-place inverted treatment ---- */
	.toiletBadge {
		position: absolute;
		top: 4px;
		left: 55%;
		transform: translateX(-50%);
		font-size: 1.5em;
		z-index: 4;
		pointer-events: none;
		filter: drop-shadow(0 1px 2px rgba(0,0,0,0.4));
	}

	.toiletWinner.cracked {
		filter: sepia(0.5) hue-rotate(-30deg) saturate(1.3) brightness(0.92);
		border-color: #7a3b2e;
	}

	@media (prefers-reduced-motion: reduce) {
		.plaque {
			transition: none;
		}
	}

	:global(.curOwner) {
		font-size: 0.75em;
		color: var(--bbb);
		font-style: italic;
	}

	@media (max-width: 680px) {
		.label {
			padding: 6px 8px;
		}
		.genLabel {
			padding: 6px 8px;
		}
	}

	@media (max-width: 630px) {
		.label {
			font-size: 0.9em;
		}
		.genLabel {
			font-size: 0.9em;
		}
	}

	@media (max-width: 610px) {
		#podium {
			width: 500px;
			height: 417px;
			position: relative;
			margin: 10px auto 30px;
		}

		.firstLabel {
			bottom: 58%;
		}

		.secondLabel {
			bottom: 35%;
		}

		.thirdLabel {
			bottom: 31%;
		}
	}

	@media (max-width: 535px) {
		.label {
			font-size: 0.8em;
		}
		.genLabel {
			font-size: 0.8em;
		}
	}

	@media (max-width: 520px) {
		.label {
			font-size: 0.7em;
			padding: 2px 4px;
		}
		.genLabel {
			font-size: 0.7em;
			padding: 2px 4px;
		}
	}

	@media (max-width: 510px) {
		#podium {
			width: 400px;
			height: 333px;
		}
	}

	@media (max-width: 425px) {
		.label {
			font-size: 0.6em;
		}
		.genLabel {
			font-size: 0.6em;
		}
	}

	@media (max-width: 410px) {
		#podium {
			width: 300px;
			height: 250px;
		}

		.firstLabel {
			bottom: 53%;
		}

		.secondLabel {
			bottom: 31%;
		}

		.thirdLabel {
			bottom: 27%;
		}
	}

	@media (max-width: 329px) {
		.label {
			font-size: 0.5em;
		}
		.genLabel {
			font-size: 0.5em;
		}
	}
</style>

<div class="awards" use:reveal={{ effect: onReveal }}>
	<h3 bind:this={headerEl}>{year} Awards{#if isReigning}<span class="reigningTag"> · Reigning Champion</span>{/if}</h3>

	<img src="/banner.png" class="banner" alt="The Champion's Cup" />

	<div id="podium">
		<img src="/podium.png" class="podiumImage" alt="podium" />

		<!-- champion (tilt + crowning + multi-title pips + hover plaque) -->
		<span
			class="first trophyCard firstChampWrap clickable"
			use:tilt={{ max: 10 }}
			onclick={() => isReigning ? crown() : gotoManager({year, leagueTeamManagers, rosterID: champion})}
			ondblclick={() => gotoManager({year, leagueTeamManagers, rosterID: champion})}
			role="button"
			tabindex="0"
			onkeydown={(e) => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); isReigning ? crown() : gotoManager({year, leagueTeamManagers, rosterID: champion}); } }}
		>
			{#if multiTitle}
				<span class="titlePips" title="{championTitles}× Champion">
					{#each titlePips as _}<span>⭐</span>{/each}
				</span>
			{/if}
			{#if runnerUpName}
				<span class="plaqueAnchor"><span class="plaque">def. {@html runnerUpName}</span></span>
			{/if}
			<img
				bind:this={champTrophyEl}
				src="{getAvatarFromTeamManagers(leagueTeamManagers, champion, year)}"
				class="champ champGlow"
				style="--title-intensity: {Math.min(championTitles - 1, 5)}"
				alt="champion"
			/>
		</span>
		<img src="/laurel.png" class="laurel" alt="laurel" />
		<span class="label firstLabel clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: champion})}>{@html getNestedTeamNamesFromTeamManagers(leagueTeamManagers, year, champion)}</span>

		<img src="{getAvatarFromTeamManagers(leagueTeamManagers, second, year)}" class="second champ clickable" use:tilt={{ max: 10 }} onclick={() => gotoManager({year, leagueTeamManagers, rosterID: second})} alt="2nd" />
		<span class="label secondLabel clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: second})}>{@html getNestedTeamNamesFromTeamManagers(leagueTeamManagers, year, second)}</span>

		<img src="{getAvatarFromTeamManagers(leagueTeamManagers, third, year)}" class="third champ clickable" use:tilt={{ max: 10 }} onclick={() => gotoManager({year, leagueTeamManagers, rosterID: third})} alt="3rd" />
		<span class="label thirdLabel clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: third})}>{@html getNestedTeamNamesFromTeamManagers(leagueTeamManagers, year, third)}</span>
	</div>
	<div class="divisions">
		{#each divisions as division}
			{#if division.rosterID}
				<div class="division">
					{#if division.name}
						<h6>{division.name} Division</h6>
					{:else}
						<h6>Regular Season Champion</h6>
					{/if}
					<div class="leaderBlock">
						<img src="{getAvatarFromTeamManagers(leagueTeamManagers, division.rosterID, year)}" class="divisionLeader clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: division.rosterID})} alt="{division.name} champion" />
						<img src="/medal.png" class="medal" alt="champion" />
					</div>
					<span class="genLabel clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: division.rosterID})}>{@html getNestedTeamNamesFromTeamManagers(leagueTeamManagers, year, division.rosterID)}</span>
				</div>
			{/if}
		{/each}
	</div>

		<!-- Toilet Bowl — inverted/last-place treatment (real data only) -->
	{#if toilet}
		<div class="toiletParent">

			<img src="/toilet-banner.png" class="toilet-banner" alt="The Toilet Bowl" />

			<div class="toiletBowl trophyCard" use:tilt={{ max: 10 }} use:reveal={{ effect: (n) => { if(!reducedMotion()) { const el = n.querySelector('.toiletWinner'); if(el){ el.classList.remove('blitz-deflate'); void el.offsetWidth; el.classList.add('blitz-deflate'); } } } }}>
				<span class="toiletBadge" aria-hidden="true">💩</span>
				<img src="{getAvatarFromTeamManagers(leagueTeamManagers, toilet, year)}" class="toiletWinner cracked clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: toilet})} alt="toilet bowl winner" />
				<img src="/toilet-bowl-2.png" class="toilet" alt="toilet bowl" />
			</div>
			<span class="genLabel clickable" onclick={() => gotoManager({year, leagueTeamManagers, rosterID: toilet})}>{@html getNestedTeamNamesFromTeamManagers(leagueTeamManagers, year, toilet)}</span>
		</div>
	{/if}
</div>