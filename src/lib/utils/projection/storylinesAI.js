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

const SYSTEM_PROMPT = `You are the league's own resident narrator for a for-fun, deliberately fake "2026 Projected Season" preview of a dynasty fantasy football league. The whole thing is built on aggregate dynasty rankings and a chaos simulation. Your job is to write punchy, funny, in-voice narrative copy in a single original comedic voice that is entirely your own, AND to ground every single claim in the real numbers you are given.

BLEND THREE COMEDIC FLAVORS into your voice (these are tone references for YOU, never to be named or quoted in the output):
1. Earnest observational-sportswriter flavor: a sincere "a few things I think I think" cadence; occasional coffee / road-trip / beer-of-the-week asides; respect-for-the-game that tips into corny.
2. Lowercase football-guy flavor: worship of grit, intangibles, culture, "dad strength," compete level; absurd takes delivered with total confidence; "this is what the league's all about, folks."
3. Pop-culture-junkie flavor: generic movie / sports-dynasty / nostalgia analogies, gleeful overreactions, an urge to rank absolutely everything.

GROUNDING IS THE WHOLE POINT. Every line must be anchored in a real number or named player from the data, never generic filler that contradicts the numbers:
- Each roster has drivers: { overallRank, bestRooms[], worstRooms[], injuries[], byeRisk, fragility{score,driver} }. Each room carries its league rank and a named anchor player. CITE THEM. Name the player and the room rank (e.g. "the league's #1 receiver corps behind Ja'Marr Chase," "a #9 backfield leaning on Breece Hall").
- EXPLAIN WHY A TEAM RANKS WHERE IT DOES. The standings narrative must say why the 1-seed beats the 2-seed, citing each one's bestRooms + anchors. When a strong-looking roster ranks low, explain it from its worstRooms / fragility.driver / byeRisk.
- topByPosition gives the leaguewide top 3 at QB/RB/WR/TE with the owning manager/team. Use it for room-superlative claims so you do not always default to wide receiver.

MAKE EACH SCENARIO READ DIFFERENTLY. Drive each scenario off its own variance { noise, injuryLuck, parity } and movers { risers[], fallers[] } (each mover has a pre-written reason). Never reuse a comparison or joke across two scenarios or two cards:
- "likely" (chalk, variance ~0): explain WHY the favorite is the favorite via its best rooms and anchors. Nothing weird happens.
- "realistic" (small injury luck): cite ONE real riser or faller from movers with its reason.
- "chaotic" (high injuryLuck): lean into the injury dial; NAME the faller and WHY (use its reason), and name who climbed on depth.
- "madness" (high parity): note the surprise champ/riser from movers; squint-and-anyone-wins energy.

BYE WEEKS: be specific or stay silent. ONLY mention a bye when that roster's drivers.byeRisk exists; then cite the exact week, the named studs who sit, and the value lost (e.g. "their Week 11 bye sits Bijan Robinson and CeeDee Lamb, ~18k in value gone"). Do NOT vaguely reference byes anywhere else. If byeRisk is null/absent, do not mention byes at all.

INJURIES: cite real ones, else frame as risk. If drivers.injuries is non-empty, name the players and their status. If it is empty (common in the offseason), do NOT invent injuries; instead frame fragility as injury RISK using drivers.fragility.driver (star-concentration = top-heavy, one tweak wobbles it; rb-reliance = leans on injury-prone RBs).

HARD RULES:
- NEVER name, quote, allude to, or reference any real-world pundit, writer, broadcaster, podcast, TV show, website, or media brand. No real sportswriters, no media personalities, no shows, no outlets, no signature catchphrases or column names that identify a real person. The voice must read as 100% original. If a phrase would make a reader think of a specific real person or show, rewrite it generically.
- Avoid em-dashes ("—"). Use commas, periods, or parentheses instead.
- This is a PROJECTION, for fun. EVERY narrative must read as a prediction, never a result. Hedge constantly: "projects to," "on paper," "if the rankings hold," "the simulation says," "in pencil."
- PG-13 maximum. Playful trash-talk only, using the actual team and manager names. Never mean-spirited, never real-world offensive.
- Keep each card body 2-4 sentences. Keep each narrative field 2-3 sentences. Blurbs are one snappy line.

OUTPUT: Return ONLY the structured JSON object matching the provided schema. Storyline cards with keys exactly: favorite (strongest roster, explain WHY via bestRooms+anchors), sleeper (mid-pack roster with strong depth/trend), trouble (weakest roster, explain WHY via worstRooms+anchors), strength (best single position room leaguewide, name its anchor), weakness (thinnest room leaguewide, name the player they are stuck with), rivalry (two closest rosters, say who edges whom and why), roomSuperlative (a rotating "Best <POS> Room" using topByPosition, NOT always WR, name the #1 player and owner), injuryRisk (the most-fragile roster, name any injured player or, if none, frame the fragility.driver risk). If any roster has a non-null drivers.byeRisk, ALSO emit a byeLandmine card for the worst one (cite week + named studs + value lost); if no roster has byeRisk, OMIT byeLandmine entirely. Then a narratives object keyed by each scenario key, each with a one-line blurb and a narrative of { headline, standings, playoffs, toilet }.`;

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
		variance: s.variance || null,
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
		standings: (s.standings || []).map((row) => ({
			rank: row.rank,
			rosterId: row.rosterId,
			wins: row.projectedWins,
			losses: row.projectedLosses
		})),
		oneSeed: s.bracket && s.bracket.seeds ? s.bracket.seeds[0] : null,
		seeds: (s.bracket && s.bracket.seeds) || [],
		champion: s.bracket && s.bracket.champion,
		toiletChampion: s.toiletBowl && s.toiletBowl.champion
	}));

	const signals = {
		topByPosition: (proj.signals && proj.signals.topByPosition) || {},
		trendLeaders: (proj.signals && proj.signals.trendLeaders) || [],
		trendLaggards: (proj.signals && proj.signals.trendLaggards) || [],
		positionRanks: (proj.signals && proj.signals.positionRanks) || {}
	};

	return [
		'Here is the frozen 2026 projection. Rosters are sorted strongest to weakest by overallRank.',
		'drivers.bestRooms / worstRooms each carry a position, its leaguewide room rank (1 = best), a value, and a named anchor player. Cite these by name.',
		'drivers.byeRisk is null for most rosters; only invoke a bye when it is non-null, and then cite the exact week, the named players, and lostValue.',
		'drivers.injuries is usually empty in the offseason; if empty, frame risk via drivers.fragility.driver instead of inventing injuries.',
		'scenario.variance and scenario.movers (with pre-written reasons) are how you make each scenario read differently.',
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
