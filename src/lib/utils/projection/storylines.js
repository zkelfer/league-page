/**
 * storylines.js — deterministic, in-voice narrative generator for the
 * "2026 Projected Season" for-fun tab.
 *
 * This is the FALLBACK and the source of truth for the output SHAPE. It stands
 * entirely on its own (no network, no SDK, no env). storylinesAI.js wraps an
 * optional Anthropic call around it but always falls back here.
 *
 * ── Voice ──────────────────────────────────────────────────────────────────
 * Every blurb blends three sportswriter voices:
 *   1. Peter King / "Monday Morning QB" — earnest, "Ten Things I Think I Think,"
 *      coffee/road-trip/beer-of-the-week asides, corny respect-for-the-game.
 *   2. PFT Commenter — lowercase football-guy worship of grit/intangibles/
 *      culture/"dad strength"/compete level; absurd confident takes;
 *      "this is what the league's all about folks."
 *   3. Bill Simmons — 2000s pop-culture + movie/NBA analogies, the Ewing Theory,
 *      overreactions, ranking everything, nostalgia.
 * Everything is hedged as a PROJECTION ("projects to," "on paper," "if the
 * rankings hold," "the simulation says"). PG-13. Playful trash-talk only, using
 * the real team/manager names. Never mean-spirited, never a stated result.
 *
 * ── Determinism ─────────────────────────────────────────────────────────────
 * No Math.random / Date.now / new Date(). Any per-team/per-scenario variety is
 * derived from a string hash of stable keys (rosterId, scenario key). Same input
 * → byte-identical output.
 *
 * ── Exports ─────────────────────────────────────────────────────────────────
 *   buildStorylines(proj)          → array of 6 cards
 *       { key, type, title, body }
 *       keys: favorite, sleeper, trouble, strength, weakness, rivalry
 *   buildScenarioNarratives(proj)  → returns the scenarios array, each scenario
 *       mutated with { blurb, narrative:{ headline, standings, playoffs, toilet } }
 *
 * Both functions are pure w.r.t. their string output. buildScenarioNarratives
 * mutates the passed proj.scenarios in place AND returns proj.scenarios.
 */

/* ───────────────────────────── helpers ───────────────────────────── */

// Tiny deterministic string hash (djb2-ish). Stable across runs.
function hash(str) {
	let h = 5381;
	const s = String(str);
	for (let i = 0; i < s.length; i++) {
		h = (h * 33) ^ s.charCodeAt(i);
	}
	// force unsigned 32-bit
	return h >>> 0;
}

// Deterministically pick one element of arr from a seed string.
function pick(arr, seed) {
	if (!arr || arr.length === 0) return '';
	return arr[hash(seed) % arr.length];
}

const POS_NAME = {
	QB: 'quarterback',
	RB: 'running back',
	WR: 'wide receiver',
	TE: 'tight end'
};
const POS_ROOM = {
	QB: 'QB room',
	RB: 'backfield',
	WR: 'receiver corps',
	TE: 'tight end room'
};

function rosterById(proj, rosterId) {
	return (proj.rosters || []).find((r) => r.rosterId === rosterId);
}

// Best (rank 1) / worst (rank N) roster for a position, league-wide.
// signals.positionRanks[pos] maps "1".."N" (1=best) → rosterId.
function roomLeaders(proj, pos) {
	const map = (proj.signals && proj.signals.positionRanks && proj.signals.positionRanks[pos]) || {};
	const ranks = Object.keys(map)
		.map(Number)
		.sort((a, b) => a - b);
	if (!ranks.length) return { best: null, worst: null };
	const best = rosterById(proj, map[String(ranks[0])]);
	const worst = rosterById(proj, map[String(ranks[ranks.length - 1])]);
	return { best, worst };
}

function teamName(r) {
	return r ? (r.teamName || '').trim() : 'a mystery team';
}
function manager(r) {
	return r ? r.managerName : 'someone';
}

function record(scn, rosterId) {
	const row = (scn.standings || []).find((s) => s.rosterId === rosterId);
	return row ? `${row.projectedWins}-${row.projectedLosses}` : '?-?';
}
function standRow(scn, rosterId) {
	return (scn.standings || []).find((s) => s.rosterId === rosterId) || null;
}

// Likelihood → little aside flavor.
const LIKELIHOOD_ASIDE = {
	Chalk: 'this is the chalkiest of chalk, the chalk you draw the hopscotch board with',
	Plausible: 'the kind of Tuesday-afternoon plausible you nod along to over a lukewarm coffee',
	Spicy: "spicy enough that you'd order it medium and still send it back",
	Lottery: 'pure Powerball energy — squint and anybody is holding the trophy'
};

/* ─── voice fragment pools (deterministically selected) ─────────────── */

// Earnest observational openers (road-trip / coffee / beer-of-the-week voice).
const KING_OPENERS = [
	'Here are a few things I think I think, and the first one is this',
	'I drove four hours through a rainstorm to tell you',
	'Beer of the week aside, the tape — er, the spreadsheet — says',
	"Coffee thought of the morning: I had the dark roast and one idea, and the idea was this",
	'Before I sign off for the week'
];

// Lowercase football-guy intangibles takes. Each is a verb-led predicate
// fragment so it slots grammatically after "that" / "who" / "whoever" / etc.
const PFT_TAKES = [
	'radiates pure dad strength and an elite compete level, folks',
	'oozes the kind of culture you cannot measure',
	'has intangibles off the charts, the kind they do NOT put in the box score',
	'embodies what the league is all about, all grit merchants and lunch-pail guys',
	'plays high-floor, high-character, hat-backwards football'
];

// Pop-culture / sports-movie comparisons, delivered as the narrator's own bits.
const SIMMONS_COMPS = [
	"this is the upset-the-favorite theory waiting to happen",
	"pencil them in like a beloved trilogy sweeping awards season",
	"giving real 'no superstar, all problem' contender vibes",
	"this is the fantasy equivalent of a perfectly cast mid-budget heist movie",
	"this is a sprawling three-hour-epic of a roster that somehow keeps its momentum"
];

/* ───────────────────────── storyline cards ───────────────────────── */

export function buildStorylines(proj) {
	const rosters = proj.rosters || [];
	if (rosters.length === 0) {
		// Fail soft — never throw at render.
		return [];
	}

	const sorted = rosters; // already strongest → weakest
	const favorite = sorted[0];
	const trouble = sorted[sorted.length - 1];

	// Sleeper: a mid-pack roster (not top 2, not bottom 2) with the best trend
	// momentum. Tie-break deterministically by rosterId.
	const midPack = sorted.slice(2, Math.max(2, sorted.length - 2));
	const trendOf = (r) =>
		(r.topPlayers || []).reduce((sum, p) => sum + (typeof p.trend === 'number' ? p.trend : 0), 0);
	let sleeper = midPack[0] || sorted[Math.floor(sorted.length / 2)] || favorite;
	for (const r of midPack) {
		const t = trendOf(r);
		const best = trendOf(sleeper);
		if (t > best || (t === best && r.rosterId < sleeper.rosterId)) sleeper = r;
	}

	// Strength / weakness: scan all four position rooms, find the single room
	// whose best occupant has the most lopsided edge, and the thinnest room.
	let strengthPos = 'QB';
	let strengthRoster = roomLeaders(proj, 'QB').best;
	let weaknessPos = 'TE';
	let weaknessRoster = roomLeaders(proj, 'TE').worst;
	let bestVal = -Infinity;
	let worstVal = Infinity;
	for (const pos of ['QB', 'RB', 'WR', 'TE']) {
		const { best, worst } = roomLeaders(proj, pos);
		if (best && best.positionStrength) {
			const v = best.positionStrength[pos] || 0;
			if (v > bestVal) {
				bestVal = v;
				strengthPos = pos;
				strengthRoster = best;
			}
		}
		if (worst && worst.positionStrength) {
			const v = worst.positionStrength[pos] || 0;
			if (v < worstVal) {
				worstVal = v;
				weaknessPos = pos;
				weaknessRoster = worst;
			}
		}
	}

	// Rivalry: the two rosters closest in overall strength.
	let a = sorted[0];
	let b = sorted[1] || sorted[0];
	let gap = Infinity;
	for (let i = 0; i < sorted.length - 1; i++) {
		const d = Math.abs((sorted[i].strength || 0) - (sorted[i + 1].strength || 0));
		if (d < gap) {
			gap = d;
			a = sorted[i];
			b = sorted[i + 1];
		}
	}

	// Top trend mover, for color in the sleeper card.
	const topMover = (proj.signals && proj.signals.trendLeaders && proj.signals.trendLeaders[0]) || null;
	// Star for the favorite: prefer a player who actually plays the team's best
	// position (so "anchors the backfield" names an RB, not the QB), then fall
	// back to the highest-value top player.
	const favPlayers = favorite.topPlayers || [];
	const topStar =
		favPlayers.find((p) => p.position === favorite.bestPosition) || favPlayers[0];

	const cards = [];

	cards.push({
		key: 'favorite',
		type: 'Title Favorite',
		title: `${teamName(favorite)} is the team to beat (on paper)`,
		body: `${pick(KING_OPENERS, 'fav' + favorite.rosterId)}: ${teamName(
			favorite
		)} grades out as the No. 1 roster in the whole simulation, and ${manager(
			favorite
		)} did not have to lift a finger for it. ${
			topStar ? `${topStar.name} anchors a ${POS_ROOM[favorite.bestPosition] || 'unit'} that ${pick(PFT_TAKES, 'favpft' + favorite.rosterId)}` : `the roster ${pick(PFT_TAKES, 'favpft' + favorite.rosterId)}`
		}. If the rankings hold, ${pick(SIMMONS_COMPS, 'favsim' + favorite.rosterId)} — but a projection is just a movie trailer, and we've all been burned by a good trailer.`
	});

	cards.push({
		key: 'sleeper',
		type: 'Sleeper',
		title: `Don't sleep on ${teamName(sleeper)}`,
		body: `Everybody's projecting the top of the board, but the simulation quietly likes ${teamName(
			sleeper
		)}. ${manager(sleeper)} is sitting on real depth${
			topMover && topMover.rosterId === sleeper.rosterId
				? ` — ${topMover.name} is up ${topMover.trend} on the 30-day trend, a guy who ${pick(PFT_TAKES, 'slppft' + sleeper.rosterId)}`
				: `, the kind of unglamorous roster construction that ${pick(PFT_TAKES, 'slppft' + sleeper.rosterId)}`
		}. ${pick(SIMMONS_COMPS, 'slpsim' + sleeper.rosterId)}. On paper this is a sneaky-good outfit; if a couple of bounces go their way, don't say the projection didn't warn you.`
	});

	cards.push({
		key: 'trouble',
		type: 'Team in Trouble',
		title: `${teamName(trouble)} projects to scuffle`,
		body: `${pick(KING_OPENERS, 'tbl' + trouble.rosterId)}: the math is not kind to ${teamName(
			trouble
		)}. ${manager(trouble)} grades out last on overall strength, thinnest at ${POS_NAME[trouble.worstPosition] || 'a key spot'} (${POS_ROOM[trouble.worstPosition] || 'that room'} ranked dead last-ish), and the simulation has them ${pick(
			['playing for moral victories', 'auditioning for the No. 1 pick', 'in full rebuild-the-vibes mode'],
			'tblpft' + trouble.rosterId
		)}. Now — projections are written in pencil, and ${pick(SIMMONS_COMPS, 'tblsim' + trouble.rosterId)} — exactly the kind of underdog arc that ruins these predictions. Prove the spreadsheet wrong.`
	});

	cards.push({
		key: 'strength',
		type: 'Biggest Strength',
		title: `${teamName(strengthRoster)}'s ${POS_ROOM[strengthPos] || 'room'} is the league's best`,
		body: `If you're ranking position rooms — and the only honest thing to do is rank everything — the best in the whole league projects to be ${teamName(
			strengthRoster
		)} at ${POS_NAME[strengthPos] || 'that spot'}. ${manager(
			strengthRoster
		)} built a ${POS_ROOM[strengthPos] || 'unit'} that ${pick(PFT_TAKES, 'strpft' + (strengthRoster ? strengthRoster.rosterId : 0) + strengthPos)}. On paper it's a cheat code; the simulation just hands them an edge there every single week. Beer of the week says enjoy it while the rankings hold.`
	});

	cards.push({
		key: 'weakness',
		type: 'Biggest Weakness',
		title: `Thinnest room in the league: ${teamName(weaknessRoster)} at ${weaknessPos}`,
		body: `Every projection has a soft spot, and the league's thinnest projects to be ${teamName(
			weaknessRoster
		)} at ${POS_NAME[weaknessPos] || 'that position'}. ${manager(
			weaknessRoster
		)} is one tweaked hamstring away from starting a guy off the waiver wire — nobody back there ${pick(PFT_TAKES, 'wkpft' + (weaknessRoster ? weaknessRoster.rosterId : 0) + weaknessPos)}, and you can feel it. ${pick(SIMMONS_COMPS, 'wksim' + (weaknessRoster ? weaknessRoster.rosterId : 0))}. It's only a projection — but on paper, that's the loose thread the whole sweater hangs on.`
	});

	cards.push({
		key: 'rivalry',
		type: 'Projected Rivalry',
		title: `${teamName(a)} vs. ${teamName(b)}: the closest projected race`,
		body: `${pick(KING_OPENERS, 'riv' + a.rosterId + b.rosterId)}: the tightest gap in the whole simulation is between ${teamName(
			a
		)} and ${teamName(b)} — separated by a rounding error on overall strength. ${manager(
			a
		)} and ${manager(
			b
		)} are basically the same roster wearing different hats, and that ${pick(PFT_TAKES, 'rivpft' + a.rosterId)}. ${pick(
			SIMMONS_COMPS,
			'rivsim' + b.rosterId
		)} — circle this one on the projected calendar, because if the rankings hold it decides everything and somebody's getting their heart broken in pencil.`
	});

	return cards;
}

/* ──────────────────── per-scenario narratives ────────────────────── */

export function buildScenarioNarratives(proj) {
	const scenarios = proj.scenarios || [];

	for (const scn of scenarios) {
		const champ = rosterById(proj, scn.bracket && scn.bracket.champion);
		const toiletChamp = rosterById(proj, scn.toiletBowl && scn.toiletBowl.champion);
		const seeds = (scn.bracket && scn.bracket.seeds) || [];
		const topSeed = rosterById(proj, seeds[0]);
		const champRow = champ ? standRow(scn, champ.rosterId) : null;
		const seedNum = champ ? seeds.indexOf(champ.rosterId) + 1 : 0;

		const seed = scn.key || 'scn';

		// ── blurb (one snappy line) ──
		scn.blurb = `${scn.label}: ${teamName(topSeed)} projects to the 1-seed, ${teamName(
			champ
		)} cuts down the nets, and ${teamName(toiletChamp)} cuts down… nothing. ${
			LIKELIHOOD_ASIDE[scn.likelihood] || 'built on nothing but rankings and chaos'
		}.`;

		// ── headline ──
		const headline = `${teamName(champ)} wins the ${scn.likelihood} timeline (${scn.tag})`;

		// ── standings narrative ──
		const second = standRow(scn, (scn.standings && scn.standings[1] && scn.standings[1].rosterId) || 0);
		const secondR = second ? rosterById(proj, second.rosterId) : null;
		const standings = `${pick(KING_OPENERS, 'st' + seed)}: if the rankings hold, ${teamName(
			topSeed
		)} is your projected 1-seed at ${topSeed ? record(scn, topSeed.rosterId) : '?-?'}, with ${teamName(
			secondR
		)} (${secondR ? record(scn, secondR.rosterId) : '?-?'}) breathing down its neck. Everybody below the playoff line is auditioning for a wild-card spot like it's an early-2000s reality dating show, and the simulation likes whoever ${pick(
			PFT_TAKES,
			'stpft' + seed
		)} to survive the bye-week gauntlet. On paper it's tidy; in pencil, it's chaos waiting to happen.`;

		// ── playoffs narrative ──
		const worstByeNote =
			champ && champ.worstByeWeek
				? `even with a brutal Week ${champ.worstByeWeek} bye projected to cost roughly ${Math.round(
						(champ.worstByeLoss || 0) / 100
				  ) / 10}k in roster value`
				: 'bye weeks and all';
		const playoffs = `Projected bracket: ${teamName(champ)}${
			seedNum > 0 ? ` rolls in as the ${ordinal(seedNum)} seed and` : ''
		} is hoisting the trophy, ${worstByeNote}. ${manager(
			champ
		)} ${pick(
			['gets to act like they planned it all along', 'will absolutely take a victory lap', "earns the bragging rights they'll never shut up about"],
			'po' + seed
		)}, and honestly ${pick(SIMMONS_COMPS, 'posim' + seed)}. Pencil it in the way you'd pencil in a sequel that hasn't been filmed yet — the simulation says champion, but the simulation has never actually watched a snap.`;

		// ── toilet narrative ──
		const toilet = `And down in the sewer, ${teamName(
			toiletChamp
		)} is projected to "win" the Toilet Bowl and the No. 1 pick — projected dead last, tank-commander behavior — a roster that ${pick(
			PFT_TAKES,
			'toi' + seed
		)} but pointed entirely in the wrong direction. ${manager(
			toiletChamp
		)}, the simulation believes in you the way I believe in a gas-station breakfast burrito: it's gonna happen, and we're all a little nervous. It's only a projection — but somebody's gotta hold the plunger.`;

		scn.narrative = { headline, standings, playoffs, toilet };
	}

	return scenarios;
}

function ordinal(n) {
	const s = ['th', 'st', 'nd', 'rd'];
	const v = n % 100;
	return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
