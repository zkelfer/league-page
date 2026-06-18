// ============================================================================
// 2026 Projected Season — deterministic projection engine (PURE).
//
// No fetching, no SvelteKit deps, no runtime randomness. Same inputs → same
// output. Every projected standing / bracket traces back to the numbers here.
// FOR-FUN tab only — its output never touches real standings/records pages.
//
// Accounts for the real fantasy schedule AND NFL bye weeks: each fantasy week
// uses a roster's *bye-aware* optimal lineup (byed starters drop, bench fills),
// so a team stacking stars on one bye week can drop a winnable game.
//
// Scenarios add deterministic variance via fixed-seed perturbation (noise +
// modeled injury fragility + parity compression) — chaotic but reproducible.
// ============================================================================

const POSITIONS = ['QB', 'RB', 'WR', 'TE'];
const INJURED = new Set(['Out', 'IR', 'PUP', 'Doubtful', 'Sus', 'NA']);

const SCENARIOS = [
	{ key: 'likely', label: 'Most Likely', likelihood: 'Chalk', noiseAmp: 0, fragAmp: 0, parity: 0,
	  tag: 'rankings hold' },
	{ key: 'realistic', label: 'Realistic', likelihood: 'Plausible', noiseAmp: 0.05, fragAmp: 0.08, parity: 0,
	  tag: 'normal bounces, a little injury luck' },
	{ key: 'chaotic', label: 'Chaotic', likelihood: 'Spicy', noiseAmp: 0.17, fragAmp: 0.30, parity: 0.30,
	  tag: 'the injury bug bites the fragile, depth wins' },
	{ key: 'madness', label: 'Madness', likelihood: 'Lottery', noiseAmp: 0.16, fragAmp: 0.15, parity: 0.55,
	  tag: 'parity maxed — anybody can win this thing' }
];

const round = (n, d = 0) => { const f = 10 ** d; return Math.round((n || 0) * f) / f; };
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const normalizeName = (name) => (name || '')
	.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/jr$|sr$|ii$|iii$|iv$|v$/g, '');

// deterministic noise in [-1,1] from a string
const seededNoise = (str) => {
	let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
	for (let i = 0; i < str.length; i++) {
		const ch = str.charCodeAt(i);
		h1 = Math.imul(h1 ^ ch, 2654435761);
		h2 = Math.imul(h2 ^ ch, 1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
	const u = (4294967296 * (2097151 & h2) + (h1 >>> 0)) / 9007199254740991;
	return u * 2 - 1;
};

const makeValueResolver = (players, playerValues, csvValues) => (playerId) => {
	if (!playerId) return 0;
	if (csvValues) {
		if (csvValues.byId && csvValues.byId[playerId] != null) return csvValues.byId[playerId];
		const p = players[playerId];
		if (p && csvValues.byName) {
			const v = csvValues.byName[normalizeName(`${p.fn} ${p.ln}`)];
			if (v != null) return v;
		}
	}
	const byId = playerValues[`sleeper_${playerId}`];
	if (byId) return byId.value || 0;
	const p = players[playerId];
	if (!p) return 0;
	const byName = playerValues[normalizeName(`${p.fn} ${p.ln}`)];
	return byName ? byName.value || 0 : 0;
};

const playerMeta = (playerId, players, playerValues) => {
	const p = players[playerId] || {};
	const fc = playerValues[`sleeper_${playerId}`] ||
		playerValues[normalizeName(`${p.fn || ''} ${p.ln || ''}`)] || {};
	return {
		id: playerId,
		name: p.fn ? `${p.fn} ${p.ln}` : (fc.name || 'Unknown'),
		position: p.pos || fc.position || '',
		team: p.t || fc.team || '',
		injury: p.is || '',
		trend: typeof fc.trend30Day === 'number' ? fc.trend30Day : 0,
	};
};

const getStarterSlots = (leagueData) => {
	const rp = leagueData?.roster_positions || [];
	const firstBench = rp.indexOf('BN');
	return (firstBench === -1 ? rp : rp.slice(0, firstBench)).filter((s) => s !== 'BN');
};

const slotEligible = (slot, pos) => {
	if (slot === pos) return true;
	if (slot === 'FLEX' || slot === 'WRRB_FLEX' || slot === 'REC_FLEX') return ['RB', 'WR', 'TE'].includes(pos);
	if (slot === 'SUPER_FLEX') return ['QB', 'RB', 'WR', 'TE'].includes(pos);
	return false;
};

// build a value-sorted pool of a roster's fantasy-relevant players
const buildPool = (rosterPlayerIds, valueFn, players, playerValues) =>
	(rosterPlayerIds || [])
		.map((id) => ({ ...playerMeta(id, players, playerValues), value: valueFn(id) }))
		.filter((p) => POSITIONS.includes(p.position))
		.sort((a, b) => b.value - a.value);

// fill the starting lineup from a pool; returns strength + composition
const fillLineup = (pool, slots) => {
	const order = slots.slice().sort((a, b) => {
		const flexRank = (s) => (['FLEX', 'WRRB_FLEX', 'REC_FLEX'].includes(s) ? 1 : s === 'SUPER_FLEX' ? 2 : 0);
		return flexRank(a) - flexRank(b);
	});
	const used = new Set();
	const starters = [];
	const positionStrength = { QB: 0, RB: 0, WR: 0, TE: 0 };
	for (const slot of order) {
		let best = null;
		for (const p of pool) { if (used.has(p.id)) continue; if (slotEligible(slot, p.position)) { best = p; break; } }
		if (best) { used.add(best.id); starters.push({ ...best, slot }); positionStrength[best.position] += best.value; }
	}
	const starterStrength = starters.reduce((t, s) => t + s.value, 0);
	const bench = pool.filter((p) => !used.has(p.id));
	const benchStrength = bench.slice(0, 6).reduce((t, p) => t + p.value, 0);
	return { strength: starterStrength + benchStrength * 0.12, starterStrength, benchStrength, starters, bench, positionStrength };
};

const fragilityScore = (lineup, rosterPlayerIds, valueFn, players, playerValues) => {
	const total = lineup.starterStrength || 1;
	let injuredVal = 0;
	for (const id of rosterPlayerIds || []) {
		const m = playerMeta(id, players, playerValues);
		if (INJURED.has(m.injury)) injuredVal += valueFn(id);
	}
	const injuryFactor = clamp(injuredVal / total, 0, 1);
	const rbReliance = clamp((lineup.positionStrength.RB || 0) / total, 0, 1);
	const top2 = lineup.starters.slice(0, 2).reduce((t, s) => t + s.value, 0);
	const concentration = clamp(top2 / total, 0, 1);
	return clamp(0.45 * injuryFactor + 0.30 * rbReliance + 0.35 * concentration - 0.18, 0, 1);
};

const winProb = (a, b, scale) => 1 / (1 + Math.exp(-(a - b) / scale));

// One scenario: perturb each roster's per-week (bye-aware) strength, walk the schedule.
const buildScenario = (cfg, base, weeklyStrength, scheduleByWeek, regularSeasonLength, playoffTeams, baseScale, meanStrength) => {
	// season-long luck factor per roster (deterministic)
	const mult = {};
	for (const rid in base) {
		const noise = seededNoise(`${rid}|${cfg.key}|s26`);
		mult[rid] = (1 + cfg.noiseAmp * noise - cfg.fragAmp * base[rid].fragility);
	}
	// perturbed strength for a roster in a given week (bye-aware base × luck × parity-compression)
	const wStrength = (rid, wk) => {
		const raw = (weeklyStrength[rid] && weeklyStrength[rid][wk] != null) ? weeklyStrength[rid][wk] : base[rid].strength;
		const compressed = meanStrength + (raw - meanStrength) * (1 - cfg.parity);
		return Math.max(1, compressed * mult[rid]);
	};

	const exp = {}, pf = {};
	for (const rid in base) { exp[rid] = 0; pf[rid] = 0; }
	for (const wk of scheduleByWeek || []) {
		for (const [a, b] of wk.pairs || []) {
			if (base[a] == null || base[b] == null) continue;
			const sa = wStrength(a, wk.week), sb = wStrength(b, wk.week);
			const pa = winProb(sa, sb, baseScale);
			exp[a] += pa; exp[b] += 1 - pa; pf[a] += sa; pf[b] += sb;
		}
	}

	const standings = Object.keys(base)
		.map((rid) => ({ rosterId: Number(rid), expWins: exp[rid], pf: pf[rid], seasonStrength: base[rid].strength * mult[rid] }))
		.sort((x, y) => y.expWins - x.expWins || y.seasonStrength - x.seasonStrength)
		.map((s, i) => ({
			rank: i + 1, rosterId: s.rosterId,
			projectedWins: Math.round(s.expWins),
			projectedLosses: regularSeasonLength - Math.round(s.expWins),
			scenarioStrength: round(s.seasonStrength),
			// scale strength-units → believable fantasy points (mean team ≈ 120/wk)
			projectedPF: round(s.pf * (120 / (meanStrength || 1)), 1),
		}));

	const strengthOf = (rid) => (base[rid]?.strength || 0) * (mult[rid] || 1);

	// playoff bracket — top seeds, single elim, higher (perturbed) strength advances
	const seeds = standings.slice(0, playoffTeams).map((s) => s.rosterId);
	const rounds = [];
	let alive = seeds.slice();
	while (alive.length > 1) {
		const games = [], next = [];
		for (let i = 0; i < alive.length / 2; i++) {
			const home = alive[i], away = alive[alive.length - 1 - i];
			const winner = strengthOf(home) >= strengthOf(away) ? home : away;
			games.push({ home, away, winner }); next.push(winner);
		}
		rounds.push(games);
		alive = next.sort((a, b) => strengthOf(b) - strengthOf(a));
	}
	const champion = alive[0] ?? seeds[0];

	// toilet bowl — bottom seeds, single elim where the WORSE team advances; champion = projected dead last
	const toiletOrder = standings.slice(-playoffTeams).map((s) => s.rosterId).sort((a, b) => strengthOf(a) - strengthOf(b));
	const toiletRounds = [];
	let aliveT = toiletOrder.slice();
	while (aliveT.length > 1) {
		const games = [], next = [];
		for (let i = 0; i < aliveT.length / 2; i++) {
			const home = aliveT[i], away = aliveT[aliveT.length - 1 - i];
			const winner = strengthOf(home) <= strengthOf(away) ? home : away;
			games.push({ home, away, winner }); next.push(winner);
		}
		toiletRounds.push(games);
		aliveT = next.sort((a, b) => strengthOf(a) - strengthOf(b));
	}
	const toiletChampion = aliveT[0] ?? toiletOrder[0];

	return {
		key: cfg.key, label: cfg.label, likelihood: cfg.likelihood, tag: cfg.tag,
		standings,
		bracket: { seeds, rounds, champion },
		toiletBowl: { seeds: toiletOrder, rounds: toiletRounds, champion: toiletChampion },
		blurb: '',
		narrative: { headline: '', standings: '', playoffs: '', toilet: '' },
	};
};

export const generateProjection = ({ rosters, players, playerValues, leagueData, teamManagers, scheduleByWeek, byeWeeks = {}, csvValues, rankingSource, now }) => {
	const valueFn = makeValueResolver(players, playerValues, csvValues);
	const slots = getStarterSlots(leagueData);
	const regularSeasonLength = (leagueData?.settings?.playoff_week_start || 15) - 1;
	const playoffTeamsRaw = leagueData?.settings?.playoff_teams || 6;
	const playoffTeams = Math.max(2, 2 ** Math.floor(Math.log2(playoffTeamsRaw)));

	const tm = (rid) => teamManagers?.teamManagersMap?.[teamManagers.currentSeason]?.[rid];
	const teamName = (rid) => tm(rid)?.team?.name || `Team ${rid}`;
	const teamAvatar = (rid) => tm(rid)?.team?.avatar || null;
	const managerName = (rid) => {
		const mgrs = tm(rid)?.managers;
		const u = mgrs && mgrs[0] ? teamManagers.users?.[mgrs[0]] : null;
		return u?.display_name || teamName(rid);
	};

	// ---- per-roster: base lineup (display) + bye-aware weekly strengths ----
	const base = {};
	const weeklyStrength = {};
	const rosterCards = [];
	for (const rid in rosters) {
		const ids = rosters[rid]?.players || [];
		const pool = buildPool(ids, valueFn, players, playerValues);
		const lineup = fillLineup(pool, slots); // full-season optimal (no byes) for ranking/display
		const fragility = fragilityScore(lineup, ids, valueFn, players, playerValues);
		base[rid] = { strength: lineup.strength, fragility };

		// per-week strength: drop players whose NFL team is on bye that week (bench fills)
		weeklyStrength[rid] = {};
		for (let w = 1; w <= regularSeasonLength; w++) {
			const wkPool = pool.filter((p) => byeWeeks[p.team] !== w);
			weeklyStrength[rid][w] = fillLineup(wkPool, slots).strength;
		}

		// hardest single bye week (most strength lost) — a fun storyline signal
		let worstByeWeek = null, worstByeLoss = 0;
		for (let w = 1; w <= regularSeasonLength; w++) {
			const loss = lineup.strength - weeklyStrength[rid][w];
			if (loss > worstByeLoss) { worstByeLoss = loss; worstByeWeek = w; }
		}

		rosterCards.push({
			rosterId: Number(rid), managerName: managerName(rid), teamName: teamName(rid), avatar: teamAvatar(rid),
			strength: round(lineup.strength), fragility: round(fragility, 2),
			worstByeWeek, worstByeLoss: round(worstByeLoss),
			positionStrength: { QB: round(lineup.positionStrength.QB), RB: round(lineup.positionStrength.RB), WR: round(lineup.positionStrength.WR), TE: round(lineup.positionStrength.TE) },
			topPlayers: lineup.starters.slice(0, 4).map((s) => ({ id: s.id, name: s.name, position: s.position, team: s.team, value: round(s.value), trend: s.trend })),
		});
	}

	// position ranks + "why"
	const posRanks = {};
	for (const pos of POSITIONS) {
		const sorted = rosterCards.slice().sort((a, b) => b.positionStrength[pos] - a.positionStrength[pos]);
		posRanks[pos] = {}; sorted.forEach((c, i) => { posRanks[pos][c.rosterId] = i + 1; });
	}
	const N = rosterCards.length;
	for (const c of rosterCards) {
		c.positionRanks = { QB: posRanks.QB[c.rosterId], RB: posRanks.RB[c.rosterId], WR: posRanks.WR[c.rosterId], TE: posRanks.TE[c.rosterId] };
		const best = POSITIONS.reduce((a, b) => (c.positionRanks[b] < c.positionRanks[a] ? b : a));
		const worst = POSITIONS.reduce((a, b) => (c.positionRanks[b] > c.positionRanks[a] ? b : a));
		c.why = `Best at ${best} (#${c.positionRanks[best]} of ${N}), thinnest at ${worst} (#${c.positionRanks[worst]})`;
		c.bestPosition = best; c.worstPosition = worst;
	}

	const strengths = rosterCards.map((c) => c.strength);
	const meanStrength = strengths.reduce((t, s) => t + s, 0) / (strengths.length || 1);
	const baseScale = Math.max(1, (Math.max(...strengths) - Math.min(...strengths)) / 6);

	const scenarios = SCENARIOS.map((cfg) =>
		buildScenario(cfg, base, weeklyStrength, scheduleByWeek, regularSeasonLength, playoffTeams, baseScale, meanStrength));

	// signals for storyline/award layers
	const allRostered = [];
	for (const rid in rosters) for (const id of rosters[rid]?.players || []) {
		const m = playerMeta(id, players, playerValues);
		if (POSITIONS.includes(m.position)) allRostered.push({ ...m, value: valueFn(id), rosterId: Number(rid), managerName: managerName(rid) });
	}
	const byTrend = allRostered.slice().filter((p) => p.value > 0).sort((a, b) => b.trend - a.trend);
	const byValue = allRostered.slice().sort((a, b) => b.value - a.value);
	const signals = {
		trendLeaders: byTrend.slice(0, 5).map((p) => ({ id: p.id, name: p.name, position: p.position, trend: round(p.trend), rosterId: p.rosterId, managerName: p.managerName, value: round(p.value) })),
		trendLaggards: byTrend.slice(-5).reverse().map((p) => ({ id: p.id, name: p.name, position: p.position, trend: round(p.trend), rosterId: p.rosterId, managerName: p.managerName, value: round(p.value) })),
		topPlayers: byValue.slice(0, 10).map((p) => ({ id: p.id, name: p.name, position: p.position, value: round(p.value), rosterId: p.rosterId, managerName: p.managerName })),
		positionRanks: posRanks,
		byeWeeks,
	};

	return {
		meta: {
			generatedAt: now || new Date().toISOString(), season: 2026,
			rankingSource: rankingSource || (csvValues ? 'csv' : 'fantasycalc'),
			regularSeasonLength, playoffTeams, leagueName: leagueData?.name || '', scenarioCount: scenarios.length,
			accountsForByes: Object.keys(byeWeeks).length > 0,
		},
		rosters: rosterCards.sort((a, b) => b.strength - a.strength),
		scenarios, signals,
		storylines: [], awards: {},
	};
};

export const SCENARIO_DEFS = SCENARIOS;
