// ============================================================================
// 2026 Projection — generate-time PIPELINE (fetch → aggregate → project → narrate).
//
// FOR-FUN tab. Runs at GENERATE time only (npm run projection:generate, or the
// dev-only /api/regenerate-projection endpoint) — NEVER in the client bundle or
// on a real page. Produces the committed src/lib/data/projected-2026.json.
//
// No Node `fs` and no SvelteKit deps here, so this module is importable by both
// the standalone node script and the dev endpoint. Callers read any CSV text
// from disk and pass it in; this module only fetches, blends, projects, and
// returns the projection object.
// ============================================================================

import { generateProjection } from "./engine.js";
import { aggregateValues, loadCsvValues, parseEcr, parseMadden } from "./aggregate.js";
import { generateNarrativesAI } from "./storylinesAI.js";

const SLEEPER = "https://api.sleeper.app";
const FANTASYCALC = "https://api.fantasycalc.com/values/current";
const j = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`fetch ${url} → ${r.status}`);
  return r.json();
};

const NFL_TEAMS = new Set([
  "ARI",
  "ATL",
  "BAL",
  "BUF",
  "CAR",
  "CHI",
  "CIN",
  "CLE",
  "DAL",
  "DEN",
  "DET",
  "GB",
  "HOU",
  "IND",
  "JAX",
  "KC",
  "LV",
  "LAC",
  "LAR",
  "MIA",
  "MIN",
  "NE",
  "NO",
  "NYG",
  "NYJ",
  "PHI",
  "PIT",
  "SF",
  "SEA",
  "TB",
  "TEN",
  "WAS",
]);

/**
 * Build the full 2026 projection object (the committed JSON's contents).
 *
 * @param {Object} opts
 * @param {string} opts.leagueId          Sleeper league id (2026 season)
 * @param {string} [opts.apiKey]          ANTHROPIC_API_KEY — enables AI narratives; omit for templates
 * @param {string} [opts.ecrCsv]          Kaggle ECR CSV text (3rd ranking source)
 * @param {string} [opts.overrideCsv]     optional sleeper_id,name,value override CSV text
 * @param {Object} [opts.weights]         { fc, proj, ecr } blend weights
 * @param {string} [opts.now]             ISO timestamp for meta.generatedAt
 * @param {(m:string)=>void} [opts.log]   progress logger
 * @returns {Promise<Object>} the projection object
 */
export async function buildProjectionJSON({
  leagueId,
  apiKey,
  ecrCsv,
  overrideCsv,
  maddenCsv,
  weights,
  now,
  log,
} = {}) {
  const say = log || (() => {});
  if (!leagueId) throw new Error("buildProjectionJSON: leagueId is required");

  say("fetching league + rosters + users…");
  const leagueData = await j(`${SLEEPER}/v1/league/${leagueId}`);
  const rostersRaw = await j(`${SLEEPER}/v1/league/${leagueId}/rosters`);
  const users = await j(`${SLEEPER}/v1/league/${leagueId}/users`);

  say("fetching players/nfl…");
  const playersRaw = await j(`${SLEEPER}/v1/players/nfl`);
  const players = {};
  for (const id in playersRaw) {
    const p = playersRaw[id];
    players[id] = {
      fn: p.first_name,
      ln: p.last_name,
      pos: p.position,
      t: p.team,
      is: p.injury_status || "",
    };
  }

  say("fetching FantasyCalc values…");
  const numQbs =
    leagueData.settings?.qb_count ||
    (leagueData.roster_positions || []).filter((x) => x === "SUPER_FLEX").length
      ? 2
      : 1;
  const isSuperflex = (leagueData.roster_positions || []).includes(
    "SUPER_FLEX",
  );
  const fc = await j(
    `${FANTASYCALC}?isDynasty=true&numQbs=${isSuperflex ? 2 : 1}&numTeams=${rostersRaw.length}&ppr=0.25`,
  );

  const regLen = (leagueData.settings?.playoff_week_start || 15) - 1;

  // one loop over the NFL weeks: build the schedule-independent season projection
  // (sum of weekly projected points) AND derive 2026 bye weeks (team absent in a week)
  say(`summing season projections + deriving byes over ${regLen} weeks…`);
  const seasonProj = {};
  const byeWeeks = {};
  for (let wk = 1; wk <= regLen; wk++) {
    let pr;
    try {
      pr = await j(
        `${SLEEPER}/projections/nfl/2026/${wk}?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE`,
      );
    } catch {
      pr = [];
    }
    const playing = new Set();
    for (const row of pr || []) {
      const pid = row.player_id || row.player?.player_id;
      const pts = row.stats?.pts_half_ppr ?? row.stats?.pts_ppr ?? 0;
      if (pid != null) seasonProj[pid] = (seasonProj[pid] || 0) + (pts || 0);
      const t = row.player?.team || row.team;
      if (t) playing.add(t);
    }
    if (playing.size > 20) {
      for (const t of NFL_TEAMS)
        if (!playing.has(t) && byeWeeks[t] == null) byeWeeks[t] = wk;
    }
  }

  say("fetching fantasy schedule…");
  const scheduleByWeek = [];
  for (let wk = 1; wk <= regLen; wk++) {
    let ms;
    try {
      ms = await j(`${SLEEPER}/v1/league/${leagueId}/matchups/${wk}`);
    } catch {
      ms = [];
    }
    const groups = {};
    for (const m of ms || []) {
      if (m.matchup_id == null) continue;
      (groups[m.matchup_id] ??= []).push(m.roster_id);
    }
    scheduleByWeek.push({
      week: wk,
      pairs: Object.values(groups).filter((g) => g.length === 2),
    });
  }

  // ── blend the three ranking sources ──────────────────────────────────────
  const ecr = parseEcr(ecrCsv || "");
  say("blending FantasyCalc + Sleeper projections + ECR…");
  const { playerValues, meta: blendMeta } = aggregateValues({
    fantasyCalc: fc,
    seasonProj,
    ecr,
    weights,
  });
  say(
    `  blend coverage: 3-source ${blendMeta.threeSource}, 2-source ${blendMeta.twoSource}, FC-only ${blendMeta.oneSource} (ECR matched ${blendMeta.ecrCovered})`,
  );
  const csvValues = loadCsvValues(overrideCsv || "") || undefined;

  // processed rosters map + minimal teamManagers (engine-shaped)
  const rosters = {};
  for (const r of rostersRaw) rosters[r.roster_id] = r;
  const usersById = {};
  for (const u of users) usersById[u.user_id] = u;
  const currentSeason = parseInt(leagueData.season);
  const tmMap = { [currentSeason]: {} };
  for (const r of rostersRaw) {
    const u = usersById[r.owner_id];
    tmMap[currentSeason][r.roster_id] = {
      team: {
        name:
          u?.metadata?.team_name || u?.display_name || `Team ${r.roster_id}`,
        avatar: u?.avatar
          ? `https://sleepercdn.com/avatars/thumbs/${u.avatar}`
          : null,
      },
      managers: [r.owner_id],
    };
  }
  const teamManagers = {
    currentSeason,
    teamManagersMap: tmMap,
    users: usersById,
  };

  const maddenByName = parseMadden(maddenCsv || "");
  say(`running Monte Carlo simulation… (madden injury data: ${Object.keys(maddenByName).length} players)`);
  const proj = generateProjection({
    rosters,
    players,
    playerValues,
    leagueData,
    teamManagers,
    scheduleByWeek,
    byeWeeks,
    csvValues,
    seasonProj,
    maddenByName,
    rankingSource:
      ecr && Object.keys(ecr).length
        ? "fantasycalc+sleeper+ecr"
        : "fantasycalc+sleeper",
    now: now || new Date().toISOString(),
  });
  proj.meta.sources = {
    ranking: proj.meta.rankingSource,
    weights: blendMeta.weights,
    coverage: {
      threeSource: blendMeta.threeSource,
      twoSource: blendMeta.twoSource,
      oneSource: blendMeta.oneSource,
      ecrMatched: blendMeta.ecrCovered,
    },
  };

  // ── narratives (AI if key present, deterministic templates otherwise) ─────
  say(
    apiKey
      ? "generating AI narratives (Bill Simmons × PFT × MMQB)…"
      : "building template narratives (no API key)…",
  );
  // Only the per-scenario narratives are used now; storyline "cards" were replaced
  // by the engine's sim-driven hooks (proj.storylines), so don't overwrite them.
  const { narratives } = await generateNarrativesAI(proj, {
    apiKey,
  });
  for (const scn of proj.scenarios) {
    const n = narratives[scn.key];
    if (n) {
      scn.blurb = n.blurb;
      scn.narrative = n.narrative;
    }
  }

  // Season "superlatives" removed — awards are now per-scenario sim outcomes.
  proj.awards = {};

  say("done.");
  return proj;
}

export default buildProjectionJSON;
