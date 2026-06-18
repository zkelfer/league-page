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

	return { wins, pf, standings, champion: playoff.champion, toiletChampion: toilet.champion, shotguns, playerPts, gamesMissed, injuryEvents };
};

/**
 * Run a scenario: N simulated seasons at a given variance/injury dial, aggregated.
 */
export const runScenario = (cfg, teams, schedule, slots, regLen, playoffTeams, byeWeeks, seededBracket, projPtsById) => {
	const slotOrder = orderSlots(slots);
	const N = cfg.trials;
	const agg = {};      // rosterId → {wins, pfTotal, champ, toilet, shotguns}
	const pAgg = {};     // playerId → {pts, gm, injCount, sigInjCount, name, pos, value}
	for (const t of teams) {
		agg[t.rosterId] = { wins: 0, pf: 0, champ: 0, toilet: 0, shotguns: 0 };
		for (const pl of t.players) pAgg[pl.id] = pAgg[pl.id] || { pts: 0, gm: 0, injCount: 0, sigInj: 0, name: pl.name, pos: pl.pos, value: pl.value, team: pl.team, rosterId: t.rosterId };
	}

	for (let n = 0; n < N; n++) {
		const rng = mulberry32(hashSeed(`${cfg.key}|${n}|mc26`));
		const r = simulateOneSeason(teams, schedule, slotOrder, regLen, playoffTeams, byeWeeks, cfg.varMult, cfg.injMult, rng, seededBracket);
		for (const t of teams) {
			agg[t.rosterId].wins += r.wins[t.rosterId];
			agg[t.rosterId].pf += r.pf[t.rosterId];
			agg[t.rosterId].shotguns += r.shotguns[t.rosterId];
		}
		agg[r.champion].champ++;
		agg[r.toiletChampion].toilet++;
		for (const id in r.playerPts) if (pAgg[id]) pAgg[id].pts += r.playerPts[id];
		for (const id in r.gamesMissed) if (pAgg[id]) pAgg[id].gm += r.gamesMissed[id];
		for (const ev of r.injuryEvents) if (pAgg[ev.id]) { pAgg[ev.id].injCount++; if (ev.weeks >= 3) pAgg[ev.id].sigInj++; }
	}

	// per-team averages → standings
	const standings = teams.map((t) => ({
		rosterId: t.rosterId,
		avgWins: agg[t.rosterId].wins / N,
		avgPF: agg[t.rosterId].pf / N,
		titleOdds: agg[t.rosterId].champ / N,
		toiletOdds: agg[t.rosterId].toilet / N,
		shotgunWeeks: agg[t.rosterId].shotguns / N
	})).sort((x, y) => y.avgWins - x.avgWins || y.avgPF - x.avgPF);

	// per-player season aggregates (means)
	const players = Object.keys(pAgg).map((id) => {
		const a = pAgg[id];
		const projTotal = projPtsById[id] != null ? projPtsById[id] : null;
		const meanPts = a.pts / N;
		return {
			id, name: a.name, pos: a.pos, value: a.value, team: a.team, rosterId: a.rosterId,
			meanPts: round(meanPts, 1),
			meanGamesMissed: round(a.gm / N, 2),
			injuryRate: round(a.injCount / N, 3),
			sigInjuryRate: round(a.sigInj / N, 3),
			vsProjection: projTotal != null ? round(meanPts - projTotal * (regLen / 17), 1) : null
		};
	});

	return { standings, players, agg, N };
};

export const round2 = round;
