// awards.js — the AWARDS layer for the for-laughs "2026 Projected Season" tab.
//
// This is a DELIBERATELY FAKE, for-fun projection baked from aggregate dynasty
// rankings at generate time. `buildAwards(proj)` is a PURE, DETERMINISTIC function:
// no Math.random, no Date.now — same `proj` in, byte-identical `awards` out. Any
// tie-break or "variety" is derived deterministically from rosterId / player id.
//
// Voice of every `detail`: a blend of Peter King "Ten Things I Think I Think"
// earnestness, PFT Commenter intangibles/"grit & culture" satire, and Bill
// Simmons-era pop-culture/NBA-movie analogies. EVERY line hedges as a PROJECTION
// ("on paper," "the sim says," "projects to") because none of this is real.
//
// Robustness: guards every array/field. Missing data => the award is omitted
// rather than thrown. Never throws on a malformed `proj`.

// ---------------------------------------------------------------------------
// tiny deterministic helpers
// ---------------------------------------------------------------------------

const isArr = (x) => Array.isArray(x) && x.length > 0;
const num = (x) => (typeof x === 'number' && !Number.isNaN(x) ? x : null);

// Stable string key for deterministic tie-breaks. Lower sorts first.
const tieKey = (...parts) => parts.map((p) => (p == null ? '' : String(p))).join('|');

// Pick the "best" item from a list by a numeric scorer (higher = better),
// breaking ties deterministically with a stable secondary key. Pure; returns
// null on an empty/invalid list.
const pickBest = (list, score, secondaryKey) => {
	if (!isArr(list)) return null;
	let best = null;
	let bestScore = -Infinity;
	let bestTie = null;
	for (const item of list) {
		if (item == null) continue;
		const s = score(item);
		if (s == null || Number.isNaN(s)) continue;
		const tie = secondaryKey ? secondaryKey(item) : '';
		if (s > bestScore || (s === bestScore && tie < bestTie)) {
			best = item;
			bestScore = s;
			bestTie = tie;
		}
	}
	return best;
};

// Resolve a manager's display team name from a rosterId (falls back gracefully).
const teamFor = (proj, rosterId) => {
	if (rosterId == null) return null;
	const rosters = isArr(proj?.rosters) ? proj.rosters : [];
	const r = rosters.find((x) => x && x.rosterId === rosterId);
	return r?.teamName || null;
};

// Find a full roster object by id.
const rosterFor = (proj, rosterId) =>
	(isArr(proj?.rosters) ? proj.rosters : []).find((x) => x && x.rosterId === rosterId) || null;

// Format a signed trend like "+463" / "-542".
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

// ---------------------------------------------------------------------------
// individual award builders — each returns an award object or null
// ---------------------------------------------------------------------------

// MVP: the single highest-value player on the strongest roster(s). `rosters` is
// pre-sorted strongest -> weakest, so we walk from the top and take the first
// roster that actually has players; within it we take the top-value guy.
const buildMvp = (proj) => {
	const rosters = isArr(proj?.rosters) ? proj.rosters : [];
	for (const r of rosters) {
		if (!r) continue;
		const top = pickBest(
			r.topPlayers,
			(p) => num(p?.value),
			(p) => tieKey(p?.id, p?.name)
		);
		if (!top) continue;
		return {
			title: 'Projected MVP',
			player: top.name || 'Unknown',
			manager: r.managerName || 'Unknown',
			team: r.teamName || null,
			detail: `The sim's MVP is ${top.name}, dragging ${r.teamName} up the rankings like prime Vince Carter in a contract year. On paper, no single asset is carrying a contender harder.`
		};
	}
	return null;
};

// Breakout: biggest POSITIVE 30-day trend from signals.trendLeaders.
const buildBreakout = (proj) => {
	const leaders = isArr(proj?.signals?.trendLeaders) ? proj.signals.trendLeaders : [];
	const pick = pickBest(
		leaders.filter((p) => num(p?.trend) != null && p.trend > 0),
		(p) => num(p.trend),
		(p) => tieKey(p?.id, p?.name)
	);
	if (!pick) return null;
	return {
		title: 'Breakout Pick',
		player: pick.name || 'Unknown',
		manager: pick.managerName || 'Unknown',
		team: teamFor(proj, pick.rosterId),
		detail: `Breakout watch: ${pick.name} carries a ${signed(pick.trend)} 30-day arrow, the kind that makes a draft room lean in. The sim projects him to pop the way Bradley Cooper did after Wedding Crashers, and ${pick.managerName} owns the upside on paper.`
	};
};

// Bust: biggest NEGATIVE 30-day trend from signals.trendLaggards.
const buildBust = (proj) => {
	const laggards = isArr(proj?.signals?.trendLaggards) ? proj.signals.trendLaggards : [];
	const pick = pickBest(
		laggards.filter((p) => num(p?.trend) != null && p.trend < 0),
		(p) => -num(p.trend), // most negative wins
		(p) => tieKey(p?.id, p?.name)
	);
	if (!pick) return null;
	return {
		title: 'Bust Risk',
		player: pick.name || 'Unknown',
		manager: pick.managerName || 'Unknown',
		team: teamFor(proj, pick.rosterId),
		detail: `Buyer beware on ${pick.name}: that ${signed(pick.trend)} trend is the projection equivalent of a straight-to-DVD sequel. The sim says ${pick.managerName} is buying high and might be cooking a Battlefield Earth, but hey, intangibles.`
	};
};

// Most Shotguns: the league's weekly punishment. Lowest projected lineup each week
// shotguns a beer; signals.shotguns counts how often each team posts the weekly low.
const buildMostShotguns = (proj) => {
	const sg = isArr(proj?.signals?.shotguns) ? proj.signals.shotguns : [];
	const pick = sg[0];
	if (!pick || !(num(pick.weeks) > 0)) return null;
	return {
		title: 'Most Shotguns (Weekly Low)',
		team: pick.teamName || 'Unknown',
		manager: pick.managerName || 'Unknown',
		player: null,
		detail: `House rule: low score each week shotguns a beer. The sim projects ${pick.teamName} to post the weekly low ${pick.weeks} time${pick.weeks === 1 ? '' : 's'}, so ${pick.managerName} is staring down roughly ${pick.weeks} beer${pick.weeks === 1 ? '' : 's'}. Hydrate accordingly.`
	};
};

// Most fragile: highest fragility roster — injury-bug bait.
const buildMostFragile = (proj) => {
	const rosters = isArr(proj?.rosters) ? proj.rosters : [];
	const pick = pickBest(
		rosters.filter((r) => num(r?.fragility) != null),
		(r) => num(r.fragility),
		(r) => tieKey(r?.rosterId, r?.teamName)
	);
	// If everyone is 0 fragility, the award is meaningless — omit it.
	if (!pick || !(num(pick.fragility) > 0)) return null;
	const pct = Math.round(num(pick.fragility) * 100);
	return {
		title: 'Most Fragile (Injury-Bug Bait)',
		team: pick.teamName || 'Unknown',
		manager: pick.managerName || 'Unknown',
		player: null,
		detail: `The team the sim's injury bug RSVPs to first is ${pick.teamName}, a ${pct}% fragility read. Grit and toughness are great, but on paper ${pick.managerName} is one hamstring away from a Grey's Anatomy bottle episode.`
	};
};

// Bye-week victim: worst worstByeLoss (biggest projected value lost to a bye).
const buildByeWeekVictim = (proj) => {
	const rosters = isArr(proj?.rosters) ? proj.rosters : [];
	const pick = pickBest(
		rosters.filter((r) => num(r?.worstByeLoss) != null),
		(r) => num(r.worstByeLoss),
		(r) => tieKey(r?.rosterId, r?.teamName)
	);
	if (!pick || !(num(pick.worstByeLoss) > 0)) return null;
	const wk = num(pick.worstByeWeek);
	const wkTxt = wk != null ? `Week ${wk}` : 'their worst bye week';
	return {
		title: 'Bye-Week Victim',
		team: pick.teamName || 'Unknown',
		manager: pick.managerName || 'Unknown',
		player: null,
		detail: `${pick.teamName} should circle ${wkTxt} now, because it reads like pure horror-movie foreshadowing. The sim projects roughly ${num(pick.worstByeLoss)?.toLocaleString?.() ?? pick.worstByeLoss} in value benched at once, and ${pick.managerName} will be coaching that week like Keanu in Speed.`
	};
};

// Deepest roster: best bench/depth. We approximate depth as the most BALANCED
// strong roster — sum of position strengths minus the spread between best and
// worst position (a one-position pony has a huge spread). Higher = deeper.
const buildDeepestRoster = (proj) => {
	const rosters = isArr(proj?.rosters) ? proj.rosters : [];
	const depthScore = (r) => {
		const ps = r?.positionStrength;
		if (!ps) return null;
		const vals = ['QB', 'RB', 'WR', 'TE'].map((k) => num(ps[k])).filter((v) => v != null);
		if (vals.length < 2) return null;
		const total = vals.reduce((a, b) => a + b, 0);
		const spread = Math.max(...vals) - Math.min(...vals);
		// Reward total strength, penalize lopsidedness.
		return total - spread;
	};
	const pick = pickBest(
		rosters,
		depthScore,
		(r) => tieKey(r?.rosterId, r?.teamName)
	);
	if (!pick) return null;
	return {
		title: 'Deepest Roster (Best Bench)',
		team: pick.teamName || 'Unknown',
		manager: pick.managerName || 'Unknown',
		player: null,
		detail: `Deepest room on paper belongs to ${pick.teamName}. The sim says ${pick.managerName} goes nine-deep like the 2004 Pistons, no superstar required, just chemistry, depth, and the kind of grit that wins ugly.`
	};
};

// One-position pony: most lopsided positionStrength (biggest best-to-worst spread).
const buildOnePositionPony = (proj) => {
	const rosters = isArr(proj?.rosters) ? proj.rosters : [];
	const spreadScore = (r) => {
		const ps = r?.positionStrength;
		if (!ps) return null;
		const vals = ['QB', 'RB', 'WR', 'TE'].map((k) => num(ps[k])).filter((v) => v != null);
		if (vals.length < 2) return null;
		return Math.max(...vals) - Math.min(...vals);
	};
	const pick = pickBest(
		rosters,
		spreadScore,
		(r) => tieKey(r?.rosterId, r?.teamName)
	);
	if (!pick) return null;
	const best = pick.bestPosition || '???';
	const worst = pick.worstPosition || '???';
	return {
		title: 'One-Position Pony',
		team: pick.teamName || 'Unknown',
		manager: pick.managerName || 'Unknown',
		player: null,
		detail: `Most one-note act in the sim is ${pick.teamName}: elite ${best}, ghost-town ${worst}. On paper ${pick.managerName} is running a Highlander offense, there can be only one (good position group).`
	};
};

// ---------------------------------------------------------------------------
// public entry point
// ---------------------------------------------------------------------------

/**
 * buildAwards(proj) — pure, deterministic. Returns the `awards` object for the
 * for-fun 2026 projection. Awards with insufficient/missing data are omitted
 * (never throws). Same input => identical output.
 *
 * @param {object} proj the projection object (meta/rosters/signals/...)
 * @returns {object} awards keyed by award name; each: { title, player, manager, team, detail }
 */
export function buildAwards(proj) {
	const safe = proj && typeof proj === 'object' ? proj : {};
	const awards = {};

	// Season "superlatives" — these are roster-CONSTRUCTION facts, so they do not
	// swing with the simulation dial. The swinging awards (MVP / Breakout / Bust /
	// Most Shotguns) are now per-scenario sim outcomes, built in the engine.
	const candidates = {
		mostFragile: buildMostFragile(safe),
		byeWeekVictim: buildByeWeekVictim(safe),
		deepestRoster: buildDeepestRoster(safe),
		onePositionPony: buildOnePositionPony(safe)
	};

	// Normalize: ensure every emitted award has all five fields present
	// (player/team default to null), and drop any that came back null.
	for (const [key, award] of Object.entries(candidates)) {
		if (!award) continue;
		awards[key] = {
			title: award.title ?? '',
			player: award.player ?? null,
			manager: award.manager ?? null,
			team: award.team ?? null,
			detail: award.detail ?? ''
		};
	}

	return awards;
}

export default buildAwards;
