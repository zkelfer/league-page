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

import { buildPlayerModel, runScenario } from './montecarlo.js';

const POSITIONS = ['QB', 'RB', 'WR', 'TE'];
const INJURED = new Set(['Out', 'IR', 'PUP', 'Doubtful', 'Sus', 'NA']);

// Monte Carlo scenario dials — variance (weekly scoring spread) + injury rate.
const MC_SCENARIOS = [
	{ key: 'likely', label: 'Most Likely', likelihood: 'Chalk', tag: 'low variance, a healthy season', trials: 2000, varMult: 1.0, injMult: 0.55 },
	{ key: 'realistic', label: 'Realistic', likelihood: 'Plausible', tag: 'normal swings, real injury luck', trials: 2000, varMult: 1.2, injMult: 1.0 },
	{ key: 'chaotic', label: 'Chaotic', likelihood: 'Spicy', tag: 'high variance, the injury bug bites', trials: 2000, varMult: 1.45, injMult: 1.7 },
	{ key: 'madness', label: 'Madness', likelihood: 'Lottery', tag: 'maximum chaos, anyone can win', trials: 2000, varMult: 1.7, injMult: 1.45 }
];

const SCENARIOS = [
	{ key: 'likely', label: 'Most Likely', likelihood: 'Chalk', noiseAmp: 0, fragAmp: 0, parity: 0,
	  tag: 'rankings hold' },
	{ key: 'realistic', label: 'Realistic', likelihood: 'Plausible', noiseAmp: 0.05, fragAmp: 0.08, parity: 0,
	  tag: 'normal bounces, a little injury luck' },
	{ key: 'chaotic', label: 'Chaotic', likelihood: 'Spicy', noiseAmp: 0.17, fragAmp: 0.30, parity: 0.30,
	  tag: 'the injury bug bites the fragile, depth wins' },
	{ key: 'madness', label: 'Madness', likelihood: 'Lottery', noiseAmp: 0.16, fragAmp: 0.15, parity: 0.55,
	  tag: 'parity maxed, anybody can win this thing' }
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
		ecrRank: typeof fc.ecrRank === 'number' ? fc.ecrRank : null,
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
	const injuredPlayers = [];
	for (const id of rosterPlayerIds || []) {
		const m = playerMeta(id, players, playerValues);
		if (INJURED.has(m.injury)) {
			const v = valueFn(id);
			injuredVal += v;
			if (POSITIONS.includes(m.position)) {
				injuredPlayers.push({ id, name: m.name, position: m.position, team: m.team, status: m.injury, value: round(v) });
			}
		}
	}
	const injuryFactor = clamp(injuredVal / total, 0, 1);
	const rbReliance = clamp((lineup.positionStrength.RB || 0) / total, 0, 1);
	const top2 = lineup.starters.slice(0, 2).reduce((t, s) => t + s.value, 0);
	const concentration = clamp(top2 / total, 0, 1);
	const score = clamp(0.45 * injuryFactor + 0.3 * rbReliance + 0.35 * concentration - 0.18, 0, 1);
	injuredPlayers.sort((a, b) => b.value - a.value);
	// which component dominates — drives the "why is this team fragile" explanation
	const comps = [
		{ key: 'injuries', v: 0.45 * injuryFactor },
		{ key: 'rb-reliance', v: 0.3 * rbReliance },
		{ key: 'star-concentration', v: 0.35 * concentration }
	].sort((a, b) => b.v - a.v);
	return { score, injuryFactor, rbReliance, concentration, injuredPlayers, driver: comps[0].key };
};

const winProb = (a, b, scale) => 1 / (1 + Math.exp(-(a - b) / scale));

// Seeded single-elim bracket with byes for non-power-of-2 fields, reseeding each
// round (the top remaining seed always draws the lowest remaining seed). For a
// 5-team field this is the standard format: seeds 1-3 bye round 1, 4 v 5 play in,
// the winner joins the top 3 in the semis. `advance(home, away)` returns the winner.
export const seededBracket = (seeds, advance) => {
	const seedIdx = {};
	seeds.forEach((rid, i) => { seedIdx[rid] = i; });
	const N = seeds.length;
	const byes = N <= 1 ? 0 : 2 ** Math.ceil(Math.log2(N)) - N; // top `byes` seeds rest round 1
	const rounds = [];

	// round 1: only the seeds below the byes actually play, paired highest-vs-lowest
	const r1Players = seeds.slice(byes);
	const r1 = [];
	for (let i = 0; i < Math.floor(r1Players.length / 2); i++) {
		const home = r1Players[i], away = r1Players[r1Players.length - 1 - i];
		r1.push({ home, away, winner: advance(home, away) });
	}
	if (r1.length) rounds.push(r1);

	// survivors = byed seeds + round-1 winners, reseeded by original seed
	let alive = [...seeds.slice(0, byes), ...r1.map((g) => g.winner)].sort((a, b) => seedIdx[a] - seedIdx[b]);
	while (alive.length > 1) {
		const games = [];
		for (let i = 0; i < alive.length / 2; i++) {
			const home = alive[i], away = alive[alive.length - 1 - i];
			games.push({ home, away, winner: advance(home, away) });
		}
		rounds.push(games);
		alive = games.map((g) => g.winner).sort((a, b) => seedIdx[a] - seedIdx[b]);
	}
	return { rounds, champion: alive[0] ?? seeds[0], byes };
};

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

	// playoff bracket — real seed count with byes for top seeds when the field
		// isn't a power of two (5 teams → seeds 1-3 bye, 4 v 5 play in), reseeded each round
		const seeds = standings.slice(0, playoffTeams).map((s) => s.rosterId);
		const playoff = seededBracket(seeds, (h, a) => (strengthOf(h) >= strengthOf(a) ? h : a));

		// toilet bowl — bottom 4, single elim where the WORSE team advances; champion = projected dead last
		const toiletCount = Math.min(4, standings.length);
		const toiletSeeds = standings.slice(-toiletCount).map((s) => s.rosterId).sort((a, b) => strengthOf(a) - strengthOf(b));
		const toilet = seededBracket(toiletSeeds, (h, a) => (strengthOf(h) <= strengthOf(a) ? h : a));

	return {
		key: cfg.key, label: cfg.label, likelihood: cfg.likelihood, tag: cfg.tag,
		variance: { noise: cfg.noiseAmp, injuryLuck: cfg.fragAmp, parity: cfg.parity },
		standings,
		bracket: { seeds, byes: playoff.byes, byeTeams: seeds.slice(0, playoff.byes), rounds: playoff.rounds, champion: playoff.champion },
		toiletBowl: { seeds: toiletSeeds, byes: toilet.byes, rounds: toilet.rounds, champion: toilet.champion },
		movers: { risers: [], fallers: [] },
		blurb: '',
		narrative: { headline: '', standings: '', playoffs: '', toilet: '' },
	};
};

export const generateProjection = ({ rosters, players, playerValues, leagueData, teamManagers, scheduleByWeek, byeWeeks = {}, csvValues, rankingSource, now, seasonProj = {}, maddenByName = {} }) => {
	const valueFn = makeValueResolver(players, playerValues, csvValues);
	const slots = getStarterSlots(leagueData);
	const regularSeasonLength = (leagueData?.settings?.playoff_week_start || 15) - 1;
	const playoffTeamsRaw = leagueData?.settings?.playoff_teams || 6;
	const totalTeams = Object.keys(rosters).length;
	const playoffTeams = clamp(playoffTeamsRaw, 2, totalTeams || playoffTeamsRaw);

	const tm = (rid) => teamManagers?.teamManagersMap?.[teamManagers.currentSeason]?.[rid];
	const teamName = (rid) => (tm(rid)?.team?.name || `Team ${rid}`).trim();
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
	const detail = {}; // per-roster intermediates needed for the drivers pass below
	for (const rid in rosters) {
		const ids = rosters[rid]?.players || [];
		const pool = buildPool(ids, valueFn, players, playerValues);
		const lineup = fillLineup(pool, slots); // full-season optimal (no byes) for ranking/display
		const fr = fragilityScore(lineup, ids, valueFn, players, playerValues);
		base[rid] = { strength: lineup.strength, fragility: fr.score };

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
		// which starters actually sit that week (their NFL team is on bye)
		const byeStarters = worstByeWeek == null ? [] : lineup.starters
			.filter((s) => byeWeeks[s.team] === worstByeWeek)
			.map((s) => ({ name: s.name, position: s.position, team: s.team, value: round(s.value) }))
			.sort((a, b) => b.value - a.value);

		detail[rid] = { lineup, ids, fr, byeStarters };
		rosterCards.push({
			rosterId: Number(rid), managerName: managerName(rid), teamName: teamName(rid), avatar: teamAvatar(rid),
			strength: round(lineup.strength), fragility: round(fr.score, 2),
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
	// overall (base-strength) rank, so drivers can explain "why #1 vs #2"
	const overallOrder = rosterCards.slice().sort((a, b) => b.strength - a.strength);
	const overallRank = {};
	overallOrder.forEach((c, i) => { overallRank[c.rosterId] = i + 1; });

	for (const c of rosterCards) {
		c.positionRanks = { QB: posRanks.QB[c.rosterId], RB: posRanks.RB[c.rosterId], WR: posRanks.WR[c.rosterId], TE: posRanks.TE[c.rosterId] };
		const best = POSITIONS.reduce((a, b) => (c.positionRanks[b] < c.positionRanks[a] ? b : a));
		const worst = POSITIONS.reduce((a, b) => (c.positionRanks[b] > c.positionRanks[a] ? b : a));
		c.bestPosition = best; c.worstPosition = worst;
		c.overallRank = overallRank[c.rosterId];

		const d = detail[c.rosterId];
		const anchorAt = (pos) => {
			const s = (d.lineup.starters || []).filter((x) => x.position === pos).sort((a, b) => b.value - a.value)[0];
			return s ? { name: s.name, value: round(s.value) } : null;
		};
		const room = (pos) => ({ pos, rank: c.positionRanks[pos], value: c.positionStrength[pos], anchor: anchorAt(pos) });
		const byRank = POSITIONS.slice().sort((a, b) => c.positionRanks[a] - c.positionRanks[b]);
		c.drivers = {
			overallRank: c.overallRank,
			bestRooms: byRank.slice(0, 2).map(room),
			worstRooms: byRank.slice(-2).reverse().map(room),
			injuries: d.fr.injuredPlayers.slice(0, 4),
			byeRisk: c.worstByeWeek ? { week: c.worstByeWeek, lostValue: c.worstByeLoss, players: d.byeStarters } : null,
			fragility: { score: round(d.fr.score, 2), driver: d.fr.driver }
		};

		// human "why" — names the anchor and, if volatile, the actual drag
		const topAnchor = c.drivers.bestRooms[0] && c.drivers.bestRooms[0].anchor;
		const dragNote = d.fr.score >= 0.4
			? `, though ${d.fr.driver === 'injuries' ? 'live injury risk' : d.fr.driver === 'star-concentration' ? 'heavy top-end concentration' : 'an RB-reliant build'} makes the floor wobbly`
			: '';
		c.why = `#${c.overallRank} overall on strength: best at ${best} (#${c.positionRanks[best]} of ${N}${topAnchor ? `, behind ${topAnchor.name}` : ''}), thinnest at ${worst} (#${c.positionRanks[worst]})${dragNote}.`;
	}

	const strengths = rosterCards.map((c) => c.strength);
	const meanStrength = strengths.reduce((t, s) => t + s, 0) / (strengths.length || 1);
	const baseScale = Math.max(1, (Math.max(...strengths) - Math.min(...strengths)) / 6);

	// ── Monte Carlo: per-player sim models (exclude NFL free agents — no team, can't
	//    score), run N sims per scenario for the title-odds DISTRIBUTION, and surface
	//    ONE representative season per scenario so timelines actually diverge: chalk
	//    for Most Likely, a genuine upset for Madness. Odds shown; winner is a choice.
	const teams = [];
	for (const rid in rosters) {
		const plist = [];
		for (const id of rosters[rid]?.players || []) {
			const m = playerMeta(id, players, playerValues);
			if (!POSITIONS.includes(m.position) || !m.team) continue; // skip free agents / no NFL team
			const md = maddenByName[normalizeName(m.name)] || null;
			plist.push(buildPlayerModel({ id, name: m.name, pos: m.position, team: m.team }, valueFn(id), seasonProj[id] != null ? seasonProj[id] : null, md, regularSeasonLength, 0.03));
		}
		teams.push({ rosterId: Number(rid), players: plist });
	}

	const scenarios = MC_SCENARIOS.map((cfg) => {
		const res = runScenario(cfg, teams, scheduleByWeek, slots, regularSeasonLength, playoffTeams, byeWeeks, seededBracket, seasonProj);
		// standings = the representative season's actual finish; titleOdds = the MC average
		const standings = res.standings.map((s) => ({
			rank: s.rank, rosterId: s.rosterId,
			projectedWins: s.wins, projectedLosses: regularSeasonLength - s.wins,
			titleOdds: s.titleOdds, playoffOdds: s.playoffOdds, toiletOdds: s.toiletOdds, projectedPF: round(s.pf), shotgunWeeks: round(s.shotgunWeeks, 1)
		}));
		const champRid = res.champion;
		const champOdds = round(res.titleOdds[champRid] || 0, 3);
		const oddsPct = Math.round(champOdds * 100);
		const upset = res.championSeed > 1;

		// concrete injuries from THIS season: who went down and for how long (varies per timeline)
		const injuryReport = res.injuries.slice(0, 4).map((p) => ({
			id: p.id, name: p.name, position: p.pos, rosterId: p.rosterId,
			teamName: teamName(p.rosterId), managerName: managerName(p.rosterId),
			weeksOut: p.weeksOut, firstWeek: p.firstWeek, missRate: p.missRate
		}));

		// awards from THIS representative season
		const mvpP = res.players.filter((p) => p.rosterId === champRid).sort((a, b) => b.simPts - a.simPts)[0];
		const buPool = res.players.filter((p) => p.vsProjection != null && p.value > 1000);
		const buP = buPool.slice().sort((a, b) => b.vsProjection - a.vsProjection)[0];
		const bsP = buPool.slice().sort((a, b) => a.vsProjection - b.vsProjection)[0];
		const sgTeam = standings.slice().sort((a, b) => b.shotgunWeeks - a.shotgunWeeks)[0];
		const bustHurt = bsP && res.injuries.some((i) => i.id === bsP.id);
		const awards = {
			mvp: mvpP ? { title: 'Timeline MVP', player: mvpP.name, team: teamName(champRid), manager: managerName(champRid), detail: `${mvpP.name} drops ${mvpP.simPts} points to carry ${teamName(champRid)} to the title in this run${upset ? `, a ${oddsPct}% long shot that actually broke right here` : ''}.` } : null,
			breakout: buP && buP.vsProjection > 0 ? { title: 'Breakout', player: buP.name, team: teamName(buP.rosterId), manager: managerName(buP.rosterId), detail: `${buP.name} smashes his projection by about ${round(buP.vsProjection)} points in this timeline.` } : null,
			bust: bsP && bsP.vsProjection < 0 ? { title: 'Bust', player: bsP.name, team: teamName(bsP.rosterId), manager: managerName(bsP.rosterId), detail: `${bsP.name} comes in roughly ${Math.abs(round(bsP.vsProjection))} points under projection here${bustHurt ? ', mostly after losing time to injury' : ''}.` } : null,
			mostShotguns: sgTeam ? { title: 'Most Shotguns', team: teamName(sgTeam.rosterId), manager: managerName(sgTeam.rosterId), player: null, detail: `${teamName(sgTeam.rosterId)} posts the weekly low ${sgTeam.shotgunWeeks} time${sgTeam.shotgunWeeks === 1 ? '' : 's'} in this run, so ${managerName(sgTeam.rosterId)} owes that many beers.` } : null
		};

		return {
			key: cfg.key, label: cfg.label, likelihood: cfg.likelihood, tag: cfg.tag,
			variance: { weeklyVariance: cfg.varMult, injuryLuck: cfg.injMult },
			trials: cfg.trials,
			standings,
			champion: { rosterId: champRid, odds: champOdds, seed: res.championSeed, isUpset: upset },
			bracket: { seeds: res.bracket.seeds, byes: res.bracket.byes, byeTeams: res.bracket.seeds.slice(0, res.bracket.byes), rounds: res.bracket.rounds, champion: champRid },
			toiletBowl: { seeds: res.toilet.seeds, byes: res.toilet.byes, rounds: res.toilet.rounds, champion: res.toiletChampion },
			injuryReport,
			awards,
			movers: { risers: [], fallers: [] },
			blurb: '', narrative: { headline: '', standings: '', playoffs: '', toilet: '' }
		};
	});

	// movers vs the 'likely' baseline (by projected wins) — what shifts per timeline
	const likely = scenarios.find((s) => s.key === 'likely') || scenarios[0];
	const likelyRank = {};
	(likely.standings || []).forEach((row) => { likelyRank[row.rosterId] = row.rank; });
	for (const scn of scenarios) {
		const hurt = new Set((scn.injuryReport || []).map((i) => i.rosterId));
		const moves = (scn.standings || []).map((row) => ({ rosterId: row.rosterId, delta: (likelyRank[row.rosterId] || row.rank) - row.rank }));
		const reasonFor = (rid, dir) => {
			if (scn.key === 'likely') return 'chalk, the rankings held';
			if (dir === 'down') return hurt.has(rid) ? 'a key player kept getting hurt across the sims' : 'a run of cold weeks in the sims';
			return 'depth carried them while others got unlucky';
		};
		scn.movers = {
			risers: moves.filter((m) => m.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 2).map((m) => ({ rosterId: m.rosterId, delta: m.delta, reason: reasonFor(m.rosterId, 'up') })),
			fallers: moves.filter((m) => m.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 2).map((m) => ({ rosterId: m.rosterId, delta: m.delta, reason: reasonFor(m.rosterId, 'down') }))
		};
	}

	// signals for storyline/award layers
	const allRostered = [];
	for (const rid in rosters) for (const id of rosters[rid]?.players || []) {
		const m = playerMeta(id, players, playerValues);
		if (POSITIONS.includes(m.position)) allRostered.push({ ...m, value: valueFn(id), rosterId: Number(rid), managerName: managerName(rid) });
	}
	const byTrend = allRostered.slice().filter((p) => p.value > 0).sort((a, b) => b.trend - a.trend);
	const byValue = allRostered.slice().sort((a, b) => b.value - a.value);
	// top 3 players at each position, league-wide — the "projected positional rankings"
	const topByPosition = {};
	for (const pos of POSITIONS) {
		topByPosition[pos] = byValue.filter((p) => p.position === pos).slice(0, 3).map((p, i) => ({
			rank: i + 1, id: p.id, name: p.name, team: p.team, value: round(p.value), trend: round(p.trend),
			rosterId: p.rosterId, managerName: p.managerName, teamName: teamName(p.rosterId)
		}));
	}
	const signals = {
		trendLeaders: byTrend.slice(0, 5).map((p) => ({ id: p.id, name: p.name, position: p.position, trend: round(p.trend), rosterId: p.rosterId, managerName: p.managerName, value: round(p.value) })),
		trendLaggards: byTrend.slice(-5).reverse().map((p) => ({ id: p.id, name: p.name, position: p.position, trend: round(p.trend), rosterId: p.rosterId, managerName: p.managerName, value: round(p.value) })),
		topPlayers: byValue.slice(0, 10).map((p) => ({ id: p.id, name: p.name, position: p.position, value: round(p.value), rosterId: p.rosterId, managerName: p.managerName })),
		topByPosition,
		positionRanks: posRanks,
		byeWeeks,
	};

	// ── Sim-driven storyline hooks: short, number-backed takes pulled straight from
	//    the Monte Carlo (favorite, bubble team, poop lock, chaos riser, injury risk,
	//    most volatile). Realistic = canonical odds; likely/madness = the chaos delta.
	const scnOf = (k) => scenarios.find((s) => s.key === k) || scenarios[0];
	const realistic = scnOf('realistic'), likelyS = scnOf('likely'), madnessS = scnOf('madness'), chaoticS = scnOf('chaotic');
	const rowOf = (scn, rid) => (scn.standings || []).find((s) => s.rosterId === rid);
	const rids = (realistic.standings || []).map((s) => s.rosterId);
	const pctTxt = (v) => `${Math.round((v || 0) * 100)}%`;
	const storylines = [];
	if (realistic.standings && realistic.standings.length) {
		const byTitle = realistic.standings.slice().sort((a, b) => b.titleOdds - a.titleOdds);
		const fav = byTitle[0];
		storylines.push({ key: 'favorite', label: 'Title Favorite', team: teamName(fav.rosterId), manager: managerName(fav.rosterId), value: pctTxt(fav.titleOdds), detail: `The sim's pick to win it all, hoisting the trophy in ${pctTxt(fav.titleOdds)} of simulated seasons.` });

		const bubble = realistic.standings.slice().sort((a, b) => Math.abs(a.playoffOdds - 0.5) - Math.abs(b.playoffOdds - 0.5))[0];
		storylines.push({ key: 'bubble', label: 'On the Bubble', team: teamName(bubble.rosterId), manager: managerName(bubble.rosterId), value: pctTxt(bubble.playoffOdds), detail: `A coin flip to make the playoffs at ${pctTxt(bubble.playoffOdds)} — this season swings on a few weeks.` });

		const poop = realistic.standings.slice().sort((a, b) => b.toiletOdds - a.toiletOdds)[0];
		storylines.push({ key: 'poop', label: 'Toilet Bowl Favorite', team: teamName(poop.rosterId), manager: managerName(poop.rosterId), value: pctTxt(poop.toiletOdds), detail: `Finishes dead last in ${pctTxt(poop.toiletOdds)} of sims. Keep the plunger handy.` });

		// chaos riser: biggest title-odds gain from the calm timeline to Madness
		let riser = null, riserGain = -2;
		for (const rid of rids) { const g = (rowOf(madnessS, rid)?.titleOdds || 0) - (rowOf(likelyS, rid)?.titleOdds || 0); if (g > riserGain) { riserGain = g; riser = rid; } }
		if (riser != null) storylines.push({ key: 'chaos', label: 'Chaos Agent', team: teamName(riser), manager: managerName(riser), value: pctTxt(rowOf(madnessS, riser)?.titleOdds), detail: `Gains the most when the league goes haywire — title odds jump to ${pctTxt(rowOf(madnessS, riser)?.titleOdds)} in the Madness timeline.` });

		// injury risk: the star the chaotic timeline punished hardest
		const gi = (chaoticS.injuryReport || [])[0];
		if (gi) storylines.push({ key: 'injury', label: 'Injury Risk', team: gi.teamName, manager: gi.managerName, player: gi.name, value: pctTxt(gi.missRate), detail: `${gi.name} carries real injury risk (${pctTxt(gi.missRate)} to miss 3+ games in a season) — ${gi.teamName}'s ceiling rides on his health.` });

		// most volatile: widest projected-win range across the four timelines
		let vol = null, volRange = -1;
		for (const rid of rids) { const ws = scenarios.map((s) => rowOf(s, rid)?.projectedWins ?? 0); const r = Math.max(...ws) - Math.min(...ws); if (r > volRange) { volRange = r; vol = rid; } }
		if (vol != null) storylines.push({ key: 'volatile', label: 'Most Volatile', team: teamName(vol), manager: managerName(vol), value: `${volRange}-win swing`, detail: `The widest spread of outcomes across the timelines — a contender in one, a flop in another.` });
	}

	return {
		meta: {
			generatedAt: now || new Date().toISOString(), season: 2026,
			rankingSource: rankingSource || (csvValues ? 'csv' : 'fantasycalc'),
			regularSeasonLength, playoffTeams, leagueName: leagueData?.name || '', scenarioCount: scenarios.length,
			accountsForByes: Object.keys(byeWeeks).length > 0,
		},
		rosters: rosterCards.sort((a, b) => b.strength - a.strength),
		scenarios, signals,
		storylines, awards: {},
	};
};

export const SCENARIO_DEFS = SCENARIOS;
