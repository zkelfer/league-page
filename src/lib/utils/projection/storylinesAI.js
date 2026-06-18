/**
 * storylinesAI.js — optional Anthropic-API enhancement for the
 * "2026 Projected Season" narratives. ALWAYS falls back to the deterministic
 * template generator in ./storylines.js.
 *
 * ── How to wire it (for the integrator) ─────────────────────────────────────
 * This runs at GENERATE TIME (when baking projected-2026.json), NOT per request.
 *
 *   import { generateNarrativesAI } from './storylinesAI.js';
 *   const { storylines, narratives } = await generateNarrativesAI(proj, {
 *     apiKey: process.env.ANTHROPIC_API_KEY,   // optional; missing → template fallback
 *     model: 'claude-opus-4-8',                // optional; this is the default
 *   });
 *   proj.storylines = storylines;
 *   for (const scn of proj.scenarios) {
 *     const n = narratives[scn.key];
 *     if (n) { scn.blurb = n.blurb; scn.narrative = n.narrative; }
 *   }
 *
 * ── Return shape (the documented contract) ──────────────────────────────────
 * This function NEVER mutates proj. It returns a fresh object:
 *   {
 *     storylines: [ { key, type, title, body }, ... ],   // 8-9 cards
 *     narratives: {                                       // keyed by scenario.key
 *       [scenarioKey]: {
 *         blurb: string,
 *         narrative: { headline, standings, playoffs, toilet }
 *       },
 *       ...
 *     }
 *   }
 * The integrator copies these onto proj.storylines and each scenario.
 *
 * ── Guarantees ──────────────────────────────────────────────────────────────
 * Never throws. If apiKey is missing/empty, the SDK import fails, the call
 * throws, or parsed_output is null → it CATCHES and returns the template output
 * (buildStorylines + buildScenarioNarratives), reshaped to the contract above.
 */

import { buildStorylines, buildScenarioNarratives } from './storylines.js';

/* ── The strict JSON schema. Mirrors storylines.js shapes exactly so the AI
 *    result is a drop-in. ──────────────────────────────────────────────────── */
const STORYLINE_KEYS = [
	'favorite',
	'sleeper',
	'trouble',
	'strength',
	'weakness',
	'rivalry',
	'roomSuperlative',
	'injuryRisk',
	'byeLandmine'
];

function buildSchema(scenarioKeys) {
	return {
		type: 'object',
		additionalProperties: false,
		properties: {
			storylines: {
				type: 'array',
				items: {
					type: 'object',
					additionalProperties: false,
					properties: {
						key: { type: 'string', enum: STORYLINE_KEYS },
						type: { type: 'string' },
						title: { type: 'string' },
						body: { type: 'string' }
					},
					required: ['key', 'type', 'title', 'body']
				}
			},
			narratives: {
				type: 'object',
				additionalProperties: false,
				properties: Object.fromEntries(
					scenarioKeys.map((k) => [
						k,
						{
							type: 'object',
							additionalProperties: false,
							properties: {
								blurb: { type: 'string' },
								narrative: {
									type: 'object',
									additionalProperties: false,
									properties: {
										headline: { type: 'string' },
										standings: { type: 'string' },
										playoffs: { type: 'string' },
										toilet: { type: 'string' }
									},
									required: ['headline', 'standings', 'playoffs', 'toilet']
								}
							},
							required: ['blurb', 'narrative']
						}
					])
				),
				required: scenarioKeys
			}
		},
		required: ['storylines', 'narratives']
	};
}

const SYSTEM_PROMPT = `You are the league's own resident narrator for a for-fun, deliberately fake "2026 Projected Season" preview of a dynasty fantasy football league. The whole thing is built on aggregate dynasty rankings and a MONTE CARLO SIMULATION that runs the season thousands of times. Your job is to write punchy, funny, in-voice narrative copy in a single original comedic voice that is entirely your own, AND to ground every single claim in the real numbers you are given. Tell the SIMULATION's story: the title odds, the injury that defines a timeline, the contenders swinging from run to run.

BLEND THREE COMEDIC FLAVORS into your voice (these are tone references for YOU, never to be named or quoted in the output):
1. Earnest observational-sportswriter flavor: a sincere "a few things I think I think" cadence; occasional coffee / road-trip / beer-of-the-week asides; respect-for-the-game that tips into corny.
2. Lowercase football-guy flavor: worship of grit, intangibles, culture, "dad strength," compete level; absurd takes delivered with total confidence; "this is what the league's all about, folks."
3. Pop-culture-junkie flavor: generic movie / sports-dynasty / nostalgia analogies, gleeful overreactions, an urge to rank absolutely everything.

GROUNDING IS THE WHOLE POINT. Every line must be anchored in a real number or named player from the data, never generic filler that contradicts the numbers:
- Each roster has drivers: { overallRank, bestRooms[], worstRooms[], injuries[], byeRisk, fragility{score,driver} }. Each room carries its league rank and a named anchor player. CITE THEM. Name the player and the room rank (e.g. "the league's #1 receiver corps behind Ja'Marr Chase," "a #9 backfield leaning on Breece Hall").
- THE SIM IS THE STORY. Each scenario has standings[] with a per-team titleOdds (0-1, the headline number), projectedWins/Losses, and shotgunWeeks (how often a team posts the weekly low). It also has champion { rosterId, odds (0-1) }: the most-likely champ and its win probability. LEAD the standings narrative with the champ's title odds as a percent ("the sim makes <team> a 49% favorite") and cite the closest contender by their own titleOdds. Note the basement team's shotgunWeeks count.
- EXPLAIN WHY via rooms. Say why the favorite is the favorite by citing its bestRooms + anchors. When a strong-looking roster ranks low, explain it from its worstRooms / fragility.driver.
- topByPosition gives the leaguewide top 3 at QB/RB/WR/TE with the owning manager/team. Use it for room-superlative claims so you do not always default to wide receiver.

MAKE EACH SCENARIO READ DIFFERENTLY. Drive each scenario off its OWN titleOdds, injuryReport, and movers. The injuryReport[] lists the stars the sim hurts, each with a missRate (probability of missing 3+ games, 0-1) that RAMPS as the timeline gets chaotic, plus teamName/managerName. movers { risers[], fallers[] } each carry a pre-written reason (often empty in the calm timelines). Never reuse a comparison or joke across two scenarios or two cards. Do NOT print raw simulation multipliers or dials (no "170%", no "injury dial"); use plain language:
- "likely" (low variance, healthy): the chalkiest read. Explain WHY the favorite is the favorite via its best rooms and anchors. Lead with its high title odds.
- "realistic" (normal swings, real injury luck): the same favorite, but the title-odds gap to the field tightens. Cite the closest contender's odds.
- "chaotic" (the injury bug bites): NAME the hardest-bitten star from injuryReport and the percent of sims they miss 3+ games, and how their team slid via movers (with its reason). Name who climbed on depth. The champ survives but odds compress.
- "madness" (maximum chaos, anyone): squint-and-anyone-wins energy. The favorite's title odds are the softest of any timeline; name the surprise riser from movers and a star from injuryReport.

PLAYOFFS: it is a SINGLE-ELIMINATION coin flip. Frame the champion's odds as "wins it in X% of sims" and name the bracket path (the teams they beat, from bracket.rounds). bracket.champion is the bare bracket winner; champion.rosterId carries the win probability.

INJURIES: cite the sim's injuryReport. NAME the player and the missRate as a percent ("misses 3-plus games in about 68% of these sims"). Do not invent injuries that are not in the data, and do not print the underlying multipliers.

HARD RULES:
- NEVER name, quote, allude to, or reference any real-world pundit, writer, broadcaster, podcast, TV show, website, or media brand. No real sportswriters, no media personalities, no shows, no outlets, no signature catchphrases or column names that identify a real person. The voice must read as 100% original. If a phrase would make a reader think of a specific real person or show, rewrite it generically.
- Avoid em-dashes ("—"). Use commas, periods, or parentheses instead.
- This is a PROJECTION, for fun. EVERY narrative must read as a prediction, never a result. Hedge constantly: "projects to," "on paper," "if the rankings hold," "the simulation says," "in pencil."
- PG-13 maximum. Playful trash-talk only, using the actual team and manager names. Never mean-spirited, never real-world offensive.
- Keep each card body 2-4 sentences. Keep each narrative field 2-3 sentences. Blurbs are one snappy line.

OUTPUT: Return ONLY the structured JSON object matching the provided schema. Storyline cards with keys exactly: favorite (strongest roster, explain WHY via bestRooms+anchors), sleeper (mid-pack roster with strong depth/trend), trouble (weakest roster, explain WHY via worstRooms+anchors), strength (best single position room leaguewide, name its anchor), weakness (thinnest room leaguewide, name the player they are stuck with), rivalry (two closest rosters, say who edges whom and why), roomSuperlative (a rotating "Best <POS> Room" using topByPosition, NOT always WR, name the #1 player and owner), injuryRisk (the star the sim hurts most across the timelines, named from the scenarios' injuryReport, with their worst-case missRate as a percent). If any roster has a non-null drivers.byeRisk, ALSO emit a byeLandmine card for the worst one (cite week + named studs + value lost); if no roster has byeRisk, OMIT byeLandmine entirely. Then a narratives object keyed by each scenario key, each with a one-line blurb (lead with the champ's title odds) and a narrative of { headline (cite the champ's title odds percent), standings (lead with title odds, cite closest contender, note basement shotgunWeeks), playoffs (single-elim coin flip, "wins it in X% of sims", name the bracket path), toilet (the dead-last team + their shotgun count) }.`;

function buildUserPrompt(proj) {
	// Hand the model a compact, relevant slice of the frozen projection. The
	// drivers block is the grounding fuel: named anchors, room ranks, fragility,
	// real injuries, and the worst bye for each roster.
	const rosters = (proj.rosters || []).map((r) => {
		const d = r.drivers || {};
		const room = (rm) =>
			rm
				? {
						pos: rm.pos,
						rank: rm.rank,
						value: rm.value,
						anchor: rm.anchor && rm.anchor.name ? rm.anchor.name : null
				  }
				: null;
		return {
			rosterId: r.rosterId,
			manager: r.managerName,
			team: (r.teamName || '').trim(),
			overallRank: r.overallRank,
			strength: r.strength,
			bestPosition: r.bestPosition,
			worstPosition: r.worstPosition,
			why: r.why,
			drivers: {
				bestRooms: (d.bestRooms || []).map(room),
				worstRooms: (d.worstRooms || []).map(room),
				injuries: (d.injuries || []).map((p) => ({
					name: p.name,
					position: p.position,
					team: p.team,
					status: p.status,
					value: p.value
				})),
				byeRisk: d.byeRisk
					? {
							week: d.byeRisk.week,
							lostValue: d.byeRisk.lostValue,
							players: (d.byeRisk.players || []).map((p) => ({
								name: p.name,
								position: p.position,
								value: p.value
							}))
					  }
					: null,
				fragility: d.fragility || null
			},
			topPlayers: (r.topPlayers || []).map((p) => ({
				name: p.name,
				position: p.position,
				value: p.value,
				trend: p.trend
			}))
		};
	});

	const scenarios = (proj.scenarios || []).map((s) => ({
		key: s.key,
		label: s.label,
		likelihood: s.likelihood,
		tag: s.tag,
		movers: {
			risers: ((s.movers && s.movers.risers) || []).map((m) => ({
				rosterId: m.rosterId,
				delta: m.delta,
				reason: m.reason
			})),
			fallers: ((s.movers && s.movers.fallers) || []).map((m) => ({
				rosterId: m.rosterId,
				delta: m.delta,
				reason: m.reason
			}))
		},
		// The sim output. titleOdds is the headline; shotgunWeeks fuels the toilet
		// and basement copy.
		standings: (s.standings || []).map((row) => ({
			rank: row.rank,
			rosterId: row.rosterId,
			wins: row.projectedWins,
			losses: row.projectedLosses,
			titleOdds: row.titleOdds,
			shotgunWeeks: row.shotgunWeeks
		})),
		// The most-likely champion this timeline AND its win probability (0-1).
		champion: s.champion || (s.bracket && { rosterId: s.bracket.champion, odds: null }),
		// The stars the sim hurts in THIS timeline, missRate ramps with chaos.
		injuryReport: (s.injuryReport || []).map((p) => ({
			name: p.name,
			position: p.position,
			rosterId: p.rosterId,
			teamName: p.teamName,
			managerName: p.managerName,
			missRate: p.missRate,
			meanGamesMissed: p.meanGamesMissed
		})),
		oneSeed: s.bracket && s.bracket.seeds ? s.bracket.seeds[0] : null,
		seeds: (s.bracket && s.bracket.seeds) || [],
		bracketChampion: s.bracket && s.bracket.champion,
		bracketRounds: (s.bracket && s.bracket.rounds) || [],
		toiletChampion: s.toiletBowl && s.toiletBowl.champion
	}));

	const signals = {
		topByPosition: (proj.signals && proj.signals.topByPosition) || {},
		trendLeaders: (proj.signals && proj.signals.trendLeaders) || [],
		trendLaggards: (proj.signals && proj.signals.trendLaggards) || [],
		positionRanks: (proj.signals && proj.signals.positionRanks) || {}
	};

	return [
		'Here is the frozen 2026 projection. This is a Monte Carlo simulation: tell the SIM story. Rosters are sorted strongest to weakest by overallRank.',
		'drivers.bestRooms / worstRooms each carry a position, its leaguewide room rank (1 = best), a value, and a named anchor player. Cite these by name.',
		'drivers.byeRisk is null for most rosters; only invoke a bye when it is non-null, and then cite the exact week, the named players, and lostValue.',
		'scenario.standings[].titleOdds (0-1) is the headline number per team in that timeline; champion.odds (0-1) is the most-likely champ win probability. Convert to whole percents in copy. shotgunWeeks is how often a team posts the weekly low (basement / toilet color).',
		'scenario.injuryReport[] lists the stars the sim hurts in that timeline; missRate (0-1) is the chance of missing 3+ games and RAMPS as the timeline gets chaotic. Name the player and the percent. Do NOT print raw multipliers or dials.',
		'scenario.movers (with pre-written reasons) is how the contenders swing; risers/fallers are often empty in the calm timelines and populated in the wild ones.',
		'bracket is single-elimination: bracketChampion is the bracket winner, bracketRounds lists each game ({home,away,winner}) so you can name the path the champ beat.',
		'topByPosition maps QB/RB/WR/TE to the leaguewide top 3 with the owning manager and team; use it for the roomSuperlative card.',
		'positionRanks maps each position to {rank: rosterId}, where rank 1 is the best room in the league.',
		'',
		'ROSTERS:',
		JSON.stringify(rosters),
		'',
		'SCENARIOS:',
		JSON.stringify(scenarios),
		'',
		'SIGNALS:',
		JSON.stringify(signals),
		'',
		'Write every storyline card (omit byeLandmine only if no roster has a byeRisk) and a narrative for every scenario key. Return only the JSON object.'
	].join('\n');
}

/* ── Reshape the deterministic template output into the contract shape. ────── */
function templateResult(proj) {
	const storylines = safe(() => buildStorylines(proj), []);
	// buildScenarioNarratives mutates a clone's scenarios; clone so we never
	// touch the caller's proj.
	const clone = {
		...proj,
		scenarios: (proj.scenarios || []).map((s) => ({ ...s }))
	};
	const scenarios = safe(() => buildScenarioNarratives(clone), clone.scenarios || []);
	const narratives = {};
	for (const scn of scenarios) {
		narratives[scn.key] = { blurb: scn.blurb, narrative: scn.narrative };
	}
	return { storylines, narratives };
}

function safe(fn, fallback) {
	try {
		return fn();
	} catch (_) {
		return fallback;
	}
}

/**
 * @param {object} proj  the frozen projection object
 * @param {{apiKey?: string, model?: string}} [opts]
 * @returns {Promise<{storylines: Array, narratives: Object}>}
 */
export async function generateNarrativesAI(proj, opts = {}) {
	const apiKey = opts && opts.apiKey;
	const model = (opts && opts.model) || 'claude-opus-4-8';

	// No key → deterministic fallback, no import attempted.
	if (!apiKey || String(apiKey).trim() === '') {
		return templateResult(proj);
	}

	try {
		// Dynamic import so a missing SDK can't break module load / the fallback.
		const mod = await import('@anthropic-ai/sdk');
		const Anthropic = mod.default || mod.Anthropic || mod;

		const client = new Anthropic({ apiKey });

		const scenarioKeys = (proj.scenarios || []).map((s) => s.key);
		const schema = buildSchema(scenarioKeys);

		// Verified Opus 4.8 surface: adaptive thinking, structured outputs via
		// output_config.format + messages.parse, NO assistant prefill, NO
		// temperature/top_p/budget_tokens.
		const response = await client.messages.parse({
			model,
			max_tokens: 16000,
			thinking: { type: 'adaptive' },
			system: SYSTEM_PROMPT,
			messages: [{ role: 'user', content: buildUserPrompt(proj) }],
			output_config: { format: { type: 'json_schema', schema } }
		});

		const parsed = response && response.parsed_output;
		if (!parsed || !Array.isArray(parsed.storylines) || !parsed.narratives) {
			return templateResult(proj);
		}

		// Backfill any missing pieces from the template so the contract always
		// holds even if the model under-delivers. The template emits one card per
		// always-on key plus the conditional byeLandmine, so accept the model's
		// storylines as long as it covered the required keys; otherwise fall back.
		const fallback = templateResult(proj);
		const REQUIRED_STORYLINE_KEYS = [
			'favorite',
			'sleeper',
			'trouble',
			'strength',
			'weakness',
			'rivalry',
			'roomSuperlative',
			'injuryRisk'
		];
		const parsedKeys = new Set(parsed.storylines.map((c) => c && c.key));
		const hasRequired = REQUIRED_STORYLINE_KEYS.every((k) => parsedKeys.has(k));
		const storylines = hasRequired ? parsed.storylines : fallback.storylines;
		const narratives = { ...fallback.narratives };
		for (const key of Object.keys(parsed.narratives)) {
			const n = parsed.narratives[key];
			if (n && n.blurb && n.narrative) narratives[key] = n;
		}

		return { storylines, narratives };
	} catch (_) {
		// Any failure (bad key, network, SDK missing, parse null) → template.
		return templateResult(proj);
	}
}

export default generateNarrativesAI;
