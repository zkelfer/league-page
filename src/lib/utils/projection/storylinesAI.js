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
 *     storylines: [ { key, type, title, body }, ... ],   // 6 cards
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
const STORYLINE_KEYS = ['favorite', 'sleeper', 'trouble', 'strength', 'weakness', 'rivalry'];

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

const SYSTEM_PROMPT = `You are the league's own resident narrator for a for-fun, deliberately fake "2026 Projected Season" preview of a dynasty fantasy football league. The whole thing is built on nothing but aggregate dynasty rankings and chaos. Your job is to write punchy, funny, in-voice narrative copy in a single original comedic voice that is entirely your own.

BLEND THREE COMEDIC FLAVORS into every blurb (as your own voice — these are tone references for YOU, never to be named or quoted in the output):
1. Earnest observational-sportswriter flavor — a sincere "a few things I think I think" cadence; random coffee / road-trip / beer-of-the-week asides; respect-for-the-game that tips into corny.
2. Lowercase football-guy flavor — worship of "grit," "intangibles," "culture," "dad strength," "compete level"; absurd takes delivered with total confidence; "this is what the league's all about, folks."
3. Pop-culture-junkie flavor — generic movie / sports-dynasty / nostalgia analogies, gleeful overreactions, and an urge to rank absolutely everything.
Weave an earnest observation, an intangibles take, and a pop-culture comparison together in each blurb — all in your own narrator voice.

HARD RULES:
- NEVER name, quote, allude to, or reference any real-world pundit, writer, broadcaster, podcast, TV show, website, or media brand (no real sportswriters, no media personalities, no shows, no outlets, no signature catchphrases or column names that identify a real person). You are the league's own narrator and the voice must read as 100% original. If a phrase would make a reader think of a specific real person or show, rewrite it generically.
- This is a PROJECTION, for fun. EVERY narrative must read as a prediction, never a result. Use hedges constantly: "projects to," "on paper," "if the rankings hold," "the simulation says," "in pencil."
- PG-13 maximum. Playful trash-talk only, using the actual team and manager names from the data. Never mean-spirited, never real-world offensive.
- Use real team names, manager names, projected win-loss records, the projected champion and toilet-bowl champion (projected dead last), bye-week pain, and trend movers from the data.
- Keep each card body 2-4 sentences. Keep each narrative field 2-3 sentences. Blurbs are one snappy line.

OUTPUT: Return ONLY the structured JSON object matching the provided schema. Six storyline cards with keys exactly: favorite (strongest roster), sleeper (mid-pack roster with strong depth/trend), trouble (weakest roster), strength (best single position room league-wide), weakness (thinnest room), rivalry (two rosters closest in projected strength). Then a narratives object keyed by each scenario key, each with a one-line blurb and a narrative of { headline, standings, playoffs, toilet }.`;

function buildUserPrompt(proj) {
	// Hand the model a compact, relevant slice of the frozen projection.
	const rosters = (proj.rosters || []).map((r) => ({
		rosterId: r.rosterId,
		manager: r.managerName,
		team: (r.teamName || '').trim(),
		strength: r.strength,
		bestPosition: r.bestPosition,
		worstPosition: r.worstPosition,
		why: r.why,
		worstByeWeek: r.worstByeWeek,
		worstByeLoss: r.worstByeLoss,
		topPlayers: (r.topPlayers || []).map((p) => ({
			name: p.name,
			position: p.position,
			value: p.value,
			trend: p.trend
		}))
	}));

	const scenarios = (proj.scenarios || []).map((s) => ({
		key: s.key,
		label: s.label,
		likelihood: s.likelihood,
		tag: s.tag,
		standings: (s.standings || []).map((row) => ({
			rank: row.rank,
			rosterId: row.rosterId,
			wins: row.projectedWins,
			losses: row.projectedLosses
		})),
		oneSeed: s.bracket && s.bracket.seeds ? s.bracket.seeds[0] : null,
		champion: s.bracket && s.bracket.champion,
		toiletChampion: s.toiletBowl && s.toiletBowl.champion
	}));

	const signals = {
		trendLeaders: (proj.signals && proj.signals.trendLeaders) || [],
		trendLaggards: (proj.signals && proj.signals.trendLaggards) || [],
		positionRanks: (proj.signals && proj.signals.positionRanks) || {}
	};

	return [
		'Here is the frozen 2026 projection. Rosters are sorted strongest → weakest.',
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
		'Write all six storyline cards and a narrative for every scenario key. Return only the JSON object.'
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
		// holds even if the model under-delivers a field.
		const fallback = templateResult(proj);
		const storylines =
			parsed.storylines.length === 6 ? parsed.storylines : fallback.storylines;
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
