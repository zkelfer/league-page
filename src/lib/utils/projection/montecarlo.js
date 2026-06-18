// ============================================================================
// 2026 Projection — Monte Carlo season SIMULATOR (PURE, seeded → reproducible).
//
// Instead of a deterministic strength walk, we actually simulate the season many
// times. Each week, every player: (1) may get injured (Madden injury rating +
// position + age), and (2) scores a random weekly total ~ Normal(mean, sd) with
// a position-specific boom/bust spread. Teams start their optimal lineup of
// AVAILABLE players, matchups resolve by weekly score, and we track standings,
// the playoff bracket, the weekly low scorer (shotgun), and per-player totals.
//
// Run N seasons per scenario; scenarios are variance/injury DIALS (Most Likely →
// Madness). Because every outcome — champion, MVP, breakout/bust, shotguns,
// injuries — is an aggregate of the sims, they all swing as you crank the dial.
//
// Seeded PRNG (mulberry32) keeps the committed JSON reproducible: same inputs →
// byte-identical output. "Regenerate" re-runs the simulation.
// ============================================================================

const POSITIONS = ['QB', 'RB', 'WR', 'TE'];
const round = (n, d = 0) => { const f = 10 ** d; return Math.round((n || 0) * f) / f; };
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// ── seeded RNG ──────────────────────────────────────────────────────────────
const hashSeed = (str) => {
	let h = 1779033703 ^ str.length;
	for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
	return h >>> 0;
};
const mulberry32 = (a) => () => {
	a |= 0; a = (a + 0x6d2b79f5) | 0;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// standard normal via Box-Muller
const randNormal = (rng) => {
	let u = 0, v = 0;
	while (u === 0) u = rng();
	while (v === 0) v = rng();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

// ── per-player model ─────────────────────────────────────────────────────────
// Weekly scoring spread (coefficient of variation) by position — WR/TE boom-bust,
// QB steadiest. Multiplied by the player's weekly mean to get the weekly SD.
const POS_CV = { QB: 0.4, RB: 0.58, WR: 0.66, TE: 0.78 };
// Base expected games missed per season by position (used when no Madden match).
const POS_BASE_GM = { QB: 1.6, RB: 3.6, WR: 2.2, TE: 2.2 };
// Position injury multiplier even when Madden IS present (RBs take more hits).
const POS_INJ_MULT = { QB: 0.85, RB: 1.35, WR: 1.0, TE: 0.95 };

// Map a Madden injury rating (higher = more durable; ~74-99) to expected
// games missed across a 17-game NFL season.
const maddenInjToGamesMissed = (rating) => clamp((90 - rating) * 0.38 + 1.4, 0.3, 9);

const ageFactor = (age) => (age >= 31 ? 1.35 : age >= 29 ? 1.18 : age >= 27 ? 1.05 : age <= 23 ? 0.9 : 1.0);

// Injury severity (weeks out) distribution — drawn when an injury occurs.
const drawSeverity = (rng) => {
	const r = rng();
	if (r < 0.55) return 1;        // knock, miss a week
	if (r < 0.8) return 2;         // 2 weeks
	if (r < 0.92) return 4;        // multi-week
	if (r < 0.985) return 7;       // significant
	return 16;                     // season-ending
};

/**
 * Build a player's sim model.
 * @param {object} p        { id, name, pos, team }
 * @param {number} value    blended dynasty value (fallback for mean + replacement)
 * @param {number|null} projPts  Sleeper 2026 season projected points (preferred mean source)
 * @param {object|null} madden   { inj, age } if matched
 * @param {number} regLen   fantasy regular-season length
 * @param {number} meanValue league mean player value (to scale value→points fallback)
 */
export const buildPlayerModel = (p, value, projPts, madden, regLen, valueScale) => {
	// weekly mean points: prefer Sleeper season projection / 17, else scale from value
	const seasonPts = (typeof projPts === 'number' && projPts > 0) ? projPts : value * valueScale;
	const mu = Math.max(0, seasonPts / 17);
	const cv = POS_CV[p.pos] || 0.5;
	const sigma = mu * cv;

	// injury hazard per week: from Madden injury rating if matched, else position base
	const age = madden && typeof madden.age === 'number' ? madden.age : null;
	let gamesMissed;
	if (madden && typeof madden.inj === 'number') {
		gamesMissed = maddenInjToGamesMissed(madden.inj) * (POS_INJ_MULT[p.pos] || 1);
	} else {
		gamesMissed = (POS_BASE_GM[p.pos] || 2.2);
	}
	gamesMissed *= ageFactor(age);
	// convert expected season games missed → per-week hazard of a NEW injury.
	// (rough: an injury costs ~2.3 weeks on average, so injuries-per-season ≈ gm/2.3)
	const injPerSeason = gamesMissed / 2.3;
	const weeklyHazard = clamp(injPerSeason / 17, 0, 0.4);

	return { id: p.id, name: p.name, pos: p.pos, team: p.team, value: value || 0, mu, sigma, weeklyHazard, maddenInj: madden?.inj ?? null };
};

// optimal lineup total from a list of {pos, score} available players + slots
const bestLineupScore = (avail, slotOrder) => {
	// avail already sorted desc by score; greedy fill (flex/superflex last)
	const used = new Array(avail.length).fill(false);
	let total = 0;
	for (const slot of slotOrder) {
		for (let i = 0; i < avail.length; i++) {
			if (used[i]) continue;
			const pos = avail[i].pos;
			const ok = slot === pos
				|| ((slot === 'FLEX' || slot === 'WRRB_FLEX' || slot === 'REC_FLEX') && (pos === 'RB' || pos === 'WR' || pos === 'TE'))
				|| (slot === 'SUPER_FLEX' && (pos === 'QB' || pos === 'RB' || pos === 'WR' || pos === 'TE'));
			if (ok) { used[i] = true; total += avail[i].score; break; }
		}
	}
	return total;
};

// slot fill order: fixed positions first, flex, then superflex
const orderSlots = (slots) => slots.slice().sort((a, b) => {
	const r = (s) => (['FLEX', 'WRRB_FLEX', 'REC_FLEX'].includes(s) ? 1 : s === 'SUPER_FLEX' ? 2 : 0);
	return r(a) - r(b);
});

/**
 * Simulate ONE season.
 * @returns {object} per-team {wins, pf}, champion, toiletChampion, weekly-low tally,
 *                   per-player season points + games missed + injury events
 */
const simulateOneSeason = (teams, schedule, slotOrder, regLen, playoffTeams, byeWeeks, varMult, injMult, rng, seededBracket) => {
	const wins = {}, pf = {};
	const playerPts = {};              // playerId → total points
	const gamesMissed = {};            // playerId → weeks missed
	const injuryEvents = [];           // {id, name, value, week, weeks}
	const outUntil = {};               // playerId → week they return (carries into playoffs)
	const shotguns = {};
	const teamById = {};
	for (const t of teams) { wins[t.rosterId] = 0; pf[t.rosterId] = 0; shotguns[t.rosterId] = 0; teamById[t.rosterId] = t; }

	// one team's score for a single week: roll availability (injuries persist via
	// outUntil), roll each available player's points, start the optimal lineup.
	const teamWeekScore = (t, w, applyBye) => {
		const avail = [];
		for (const pl of t.players) {
			const onBye = applyBye && byeWeeks[pl.team] === w;
			let out = (outUntil[pl.id] || 0) > w;
			if (!out && !onBye && rng() < pl.weeklyHazard * injMult) {
				const weeks = drawSeverity(rng);
				outUntil[pl.id] = w + weeks;
				if (w <= regLen) gamesMissed[pl.id] = (gamesMissed[pl.id] || 0) + Math.min(weeks, regLen - w + 1);
				injuryEvents.push({ id: pl.id, name: pl.name, pos: pl.pos, value: pl.value, week: w, weeks });
				out = true;
			}
			if (out || onBye) continue;
			const score = Math.max(0, pl.mu + randNormal(rng) * pl.sigma * varMult);
			playerPts[pl.id] = (playerPts[pl.id] || 0) + score;
			avail.push({ pos: pl.pos, score });
		}
		avail.sort((a, b) => b.score - a.score);
		return bestLineupScore(avail, slotOrder);
	};

	// regular season
	for (let w = 1; w <= regLen; w++) {
		const tw = {};
		for (const t of teams) { tw[t.rosterId] = teamWeekScore(t, w, true); pf[t.rosterId] += tw[t.rosterId]; }
		const wk = schedule.find((s) => s.week === w);
		if (wk) for (const [a, b] of wk.pairs || []) {
			if (tw[a] == null || tw[b] == null) continue;
			if (tw[a] >= tw[b]) wins[a]++; else wins[b]++;
		}
		let lowId = null, lowVal = Infinity;
		for (const t of teams) { const v = tw[t.rosterId]; if (v < lowVal) { lowVal = v; lowId = t.rosterId; } }
		if (lowId != null) shotguns[lowId]++;
	}

	const standings = teams.map((t) => ({ rosterId: t.rosterId, wins: wins[t.rosterId], pf: pf[t.rosterId] }))
		.sort((x, y) => y.wins - x.wins || y.pf - x.pf);

	// PLAY OUT the playoffs — single elim with byes, each game a fresh simulated
	// week (so the 1-seed can absolutely lose). This is where most of the title
	// variance lives. Injuries from the regular season carry over.
	let pweek = regLen;
	const seeds = standings.slice(0, playoffTeams).map((s) => s.rosterId);
	const playGame = (h, a, lowerWins) => {
		pweek++;
		const sh = teamWeekScore(teamById[h], pweek, false);
		const sa = teamWeekScore(teamById[a], pweek, false);
		return lowerWins ? (sh <= sa ? h : a) : (sh >= sa ? h : a);
	};
	const playoff = seededBracket(seeds, (h, a) => playGame(h, a, false));

	// toilet bowl — bottom 4, worst seeded first (gets the bye), worse score advances
	const tcount = Math.min(4, standings.length);
	const tseeds = standings.slice(-tcount).map((s) => s.rosterId).reverse();
	const toilet = seededBracket(tseeds, (h, a) => playGame(h, a, true));
	const championSeed = standings.findIndex((s) => s.rosterId === playoff.champion) + 1;

	return {
		wins, pf, standings, shotguns, playerPts, gamesMissed, injuryEvents,
		champion: playoff.champion, championSeed,
		bracketSeeds: seeds, bracketRounds: playoff.rounds, bracketByes: playoff.byes,
		toiletChampion: toilet.champion, toiletSeeds: tseeds, toiletRounds: toilet.rounds, toiletByes: toilet.byes
	};
};

/**
 * Run a scenario: N simulated seasons at a given variance/injury dial, aggregated.
 */
export const runScenario = (cfg, teams, schedule, slots, regLen, playoffTeams, byeWeeks, seededBracket, projPtsById) => {
	const slotOrder = orderSlots(slots);
	const N = cfg.trials;
	const champCount = {};       // rosterId → # sims won (title ODDS)
	const madeCount = {};        // rosterId → # sims made the playoffs (PLAYOFF odds)
	const toiletCount = {};      // rosterId → # sims finished dead last (TOILET odds / "poop %")
	const sigInjCount = {};      // playerId → # sims with a 3+ week injury (aggregate)
	const pmeta = {};            // playerId → {name,pos,value,team,rosterId}
	const repByChamp = {};       // rosterId → first simulated season that team won
	for (const t of teams) {
		champCount[t.rosterId] = 0;
		madeCount[t.rosterId] = 0;
		toiletCount[t.rosterId] = 0;
		for (const pl of t.players) { pmeta[pl.id] = { name: pl.name, pos: pl.pos, value: pl.value, team: pl.team, rosterId: t.rosterId }; sigInjCount[pl.id] = 0; }
	}

	for (let n = 0; n < N; n++) {
		const rng = mulberry32(hashSeed(`${cfg.key}|${n}|mc26`));
		const r = simulateOneSeason(teams, schedule, slotOrder, regLen, playoffTeams, byeWeeks, cfg.varMult, cfg.injMult, rng, seededBracket);
		champCount[r.champion]++;
		if (toiletCount[r.toiletChampion] != null) toiletCount[r.toiletChampion]++;
		if (!repByChamp[r.champion]) repByChamp[r.champion] = r;
		for (const s of r.standings.slice(0, playoffTeams)) if (madeCount[s.rosterId] != null) madeCount[s.rosterId]++;
		const hurt = new Set();
		for (const ev of r.injuryEvents) if (ev.weeks >= 3) hurt.add(ev.id);
		for (const id of hurt) if (sigInjCount[id] != null) sigInjCount[id]++;
	}

	const titleOdds = {}, playoffOdds = {}, toiletOdds = {};
	for (const t of teams) { titleOdds[t.rosterId] = champCount[t.rosterId] / N; playoffOdds[t.rosterId] = madeCount[t.rosterId] / N; toiletOdds[t.rosterId] = toiletCount[t.rosterId] / N; }
	const missRate = {};
	for (const id in sigInjCount) missRate[id] = sigInjCount[id] / N;

	// ── The "Grand Finale": ONE simulated season. The sim still makes the call (an
	//    actual drawn season, with each team's true odds shown), but the DRAW is
	//    weighted to fit the dial so it reads right: Most Likely = the favorite,
	//    Realistic = a true sample, Chaotic/Madness lean toward a longshot.
	const winners = Object.keys(champCount).filter((r) => champCount[r] > 0);
	let finaleRid;
	if (cfg.key === 'likely') {
		finaleRid = winners.reduce((a, b) => (champCount[b] > champCount[a] ? b : a), winners[0]); // the most likely season
	} else {
		const rngDraw = mulberry32(hashSeed(`${cfg.key}|finale|mc26`));
		const weightFor = (rid) => {
			const odds = champCount[rid] / N;
			if (cfg.key === 'realistic') return odds;                       // true-to-odds sample
			if (cfg.key === 'chaotic') return Math.max(0.02, 1 - odds);     // tilt off the favorite
			return Math.pow(Math.max(0.02, 1 - odds), 2);                   // madness: strongly favor longshots
		};
		const weights = winners.map(weightFor);
		const wsum = weights.reduce((a, b) => a + b, 0) || 1;
		const d = rngDraw() * wsum;
		let acc = 0;
		finaleRid = winners[0];
		for (let i = 0; i < winners.length; i++) { acc += weights[i]; if (d <= acc) { finaleRid = winners[i]; break; } }
	}
	const rep = repByChamp[finaleRid] || Object.values(repByChamp)[0];

	// ── the representative season's concrete results ──
	const standings = rep.standings.map((s, i) => ({
		rosterId: s.rosterId, wins: s.wins, pf: s.pf, rank: i + 1,
		titleOdds: round(titleOdds[s.rosterId], 3), playoffOdds: round(playoffOdds[s.rosterId], 3), toiletOdds: round(toiletOdds[s.rosterId], 3), shotgunWeeks: rep.shotguns[s.rosterId] || 0
	}));
	const players = Object.keys(pmeta).map((id) => {
		const m = pmeta[id];
		const pts = rep.playerPts[id] || 0;
		const projTotal = projPtsById[id] != null ? projPtsById[id] * (regLen / 17) : null;
		return {
			id, name: m.name, pos: m.pos, value: m.value, team: m.team, rosterId: m.rosterId,
			simPts: round(pts, 1),
			vsProjection: projTotal != null ? round(pts - projTotal, 1) : null,
			missRate: round(missRate[id] || 0, 3)
		};
	});
	// this season's actual notable injuries (concrete weeks-out, not an average)
	const injByPlayer = {};
	for (const ev of rep.injuryEvents) {
		if (!pmeta[ev.id] || pmeta[ev.id].value < 1500) continue;
		const e = injByPlayer[ev.id] || (injByPlayer[ev.id] = { id: ev.id, name: ev.name, pos: ev.pos, value: pmeta[ev.id].value, rosterId: pmeta[ev.id].rosterId, weeksOut: 0, firstWeek: ev.week });
		e.weeksOut += ev.weeks;
		e.firstWeek = Math.min(e.firstWeek, ev.week);
	}
	const injuries = Object.values(injByPlayer).map((e) => ({ ...e, missRate: round(missRate[e.id] || 0, 3) }))
		.sort((a, b) => b.weeksOut * b.value - a.weeksOut * a.value);

	return {
		titleOdds, playoffOdds, toiletOdds, N, standings, players, injuries,
		champion: rep.champion, championSeed: rep.championSeed, toiletChampion: rep.toiletChampion,
		bracket: { seeds: rep.bracketSeeds, byes: rep.bracketByes, rounds: rep.bracketRounds },
		toilet: { seeds: rep.toiletSeeds, byes: rep.toiletByes, rounds: rep.toiletRounds }
	};
};

export const round2 = round;
