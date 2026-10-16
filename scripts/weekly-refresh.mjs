#!/usr/bin/env node
// ============================================================================
// Weekly refresh — writes src/lib/data/recaps/<year>-wkNN.json, the AI-written
// recap for the latest completed week. Run by .github/workflows/weekly-refresh.yml
// every Tuesday; safe to run by hand:
//
//   ANTHROPIC_API_KEY=... node scripts/weekly-refresh.mjs [--week N] [--force]
//
// Skips (exit 0, nothing written) in the offseason, when the week's file already
// exists (unless --force), or when ANTHROPIC_API_KEY is unset — the site then
// shows the template recap built from the same facts.
// ============================================================================

import { existsSync, mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { leagueID } from "../src/lib/utils/leagueInfo.js";
import { normalizeSeason, buildWeeklyRecap } from "../src/lib/utils/stats/core.js";

const MODEL = "claude-opus-5-5";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const argWeek = args.includes("--week") ? parseInt(args[args.indexOf("--week") + 1]) : undefined;
const force = args.includes("--force");

const setOutput = (k, v) => {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
};
const sleeper = async (path) => {
  const res = await fetch(`https://api.sleeper.app/v1/${path}`);
  if (!res.ok) throw new Error(`Sleeper ${path}: HTTP ${res.status}`);
  return res.json();
};

const state = await sleeper("state/nfl");
if (!["regular", "post"].includes(state.season_type)) {
  console.log(`Offseason (season_type=${state.season_type}); nothing to do.`);
  setOutput("wrote", "false");
  process.exit(0);
}

const league = await sleeper(`league/${leagueID}`);
const regLen = (league.settings.playoff_week_start || 15) - 1;
const weeksRaw = await Promise.all(
  Array.from({ length: regLen }, (_, i) => sleeper(`league/${leagueID}/matchups/${i + 1}`).catch(() => [])),
);
const season = normalizeSeason({ ...league, league_id: leagueID }, weeksRaw);
if (season.completedWeeks < 1) {
  console.log("No completed weeks yet; nothing to do.");
  setOutput("wrote", "false");
  process.exit(0);
}

const week = Math.min(argWeek || season.completedWeeks, season.completedWeeks);
const outDir = resolve(root, "src/lib/data/recaps");
const outFile = resolve(outDir, `${season.year}-wk${String(week).padStart(2, "0")}.json`);
if (existsSync(outFile) && !force) {
  console.log(`${outFile} already exists; skipping (use --force to rewrite).`);
  setOutput("wrote", "false");
  process.exit(0);
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.log("ANTHROPIC_API_KEY not set; the site will show the template recap.");
  setOutput("wrote", "false");
  process.exit(0);
}

const [players, users, rosters, ...txByWeek] = await Promise.all([
  sleeper("players/nfl"),
  sleeper(`league/${leagueID}/users`),
  sleeper(`league/${leagueID}/rosters`),
  ...Array.from({ length: Math.min(regLen, season.completedWeeks + 1) }, (_, i) =>
    sleeper(`league/${leagueID}/transactions/${i + 1}`).catch(() => []),
  ),
]);
const playersDict = Object.fromEntries(
  Object.entries(players).map(([id, p]) => [id, { fn: p.first_name, ln: p.last_name, pos: p.position, t: p.team }]),
);

const recap = buildWeeklyRecap(season, playersDict, txByWeek, week);

// roster_id -> "Team Name (manager)"
const userById = Object.fromEntries(users.map((u) => [u.user_id, u]));
const teamName = Object.fromEntries(
  rosters.map((r) => {
    const u = userById[r.owner_id];
    const team = u?.metadata?.team_name || u?.display_name || `Team ${r.roster_id}`;
    return [r.roster_id, u?.display_name && team !== u.display_name ? `${team} (${u.display_name})` : team];
  }),
);
const record = Object.fromEntries(recap.sos.map((r) => [r.rosterID, `${r.wins}-${r.losses}`]));
const t = (team) => team && { team: teamName[team.rosterID], points: +team.points.toFixed(2), record: record[team.rosterID] };
const a = recap.awards;

// Compact, fact-only brief. The model writes from this and nothing else.
const facts = {
  league: league.name,
  season: season.year,
  week,
  regularSeasonWeeks: season.regLen,
  games: recap.games.map((g) => ({
    winner: t(g.winner),
    loser: t(g.loser),
    margin: +g.margin.toFixed(2),
  })),
  awards: {
    highScore: t(a.high),
    lowScore: t(a.low),
    biggestBlowout: a.blowout && { winner: teamName[a.blowout.winner.rosterID], loser: teamName[a.blowout.loser.rosterID], margin: +a.blowout.margin.toFixed(2) },
    nailBiter: a.nailBiter && { winner: teamName[a.nailBiter.winner.rosterID], loser: teamName[a.nailBiter.loser.rosterID], margin: +a.nailBiter.margin.toFixed(2) },
    mostPointsLeftOnBench: a.benchBoss && { team: teamName[a.benchBoss.rosterID], pointsLeft: +a.benchBoss.benchLeft.toFixed(2), couldHaveScored: +a.benchBoss.optimal.toFixed(2) },
    unluckiestLoss: t(a.unluckiestLoss),
    luckiestWin: t(a.luckiestWin),
    playerOfTheWeek: a.mvp && { player: `${a.mvp.name} (${a.mvp.pos}, ${a.mvp.team || "FA"})`, points: a.mvp.points, team: teamName[a.mvp.rosterID] },
    bestPickup: a.bestPickup && { player: `${a.bestPickup.name} (${a.bestPickup.pos})`, points: a.bestPickup.points, team: teamName[a.bestPickup.rosterID], faab: a.bestPickup.faab, started: a.bestPickup.started },
  },
  standings: recap.sos
    .slice()
    .sort((x, y) => y.wins - x.wins || y.pf - x.pf)
    .map((r) => ({ team: teamName[r.rosterID], record: `${r.wins}-${r.losses}`, pointsFor: +r.pf.toFixed(1), luckWins: +r.luck.toFixed(2) })),
};

const SYSTEM = `You are the beat reporter for a 10-team dynasty fantasy football league's website. Write the weekly recap in a fun, trash-talking sports-column voice (think a mix of a Bill Simmons column and Monday morning sports radio), but keep it friendly: rib managers about their results, never about anything personal.

Use only the facts in the JSON brief. Do not invent injuries, trades, quotes, player stats or storylines that are not in it; if a fact is not in the brief, leave it out. Refer to teams by the names given. Numbers you mention must match the brief exactly.

Return a headline (under 90 characters) and 3 to 5 short paragraphs (2 to 4 sentences each): lead with the week's biggest story, cover every game at least briefly, and end with a look at the standings race.`;

const { default: Anthropic } = await import("@anthropic-ai/sdk");
const client = new Anthropic();

const response = await client.beta.messages.create({
  model: MODEL,
  max_tokens: 16000,
  // Server-side fallback: if a safety classifier declines, the API reruns the
  // request on Anthropic's recommended fallback model instead of failing.
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
  output_config: {
    effort: "medium",
    format: {
      type: "json_schema",
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["headline", "paragraphs"],
        properties: {
          headline: { type: "string" },
          paragraphs: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
  system: SYSTEM,
  messages: [{ role: "user", content: `Week ${week} brief:\n${JSON.stringify(facts, null, 2)}` }],
});

if (response.stop_reason === "refusal") {
  console.error(`Model declined (${response.stop_details?.category ?? "no category"}); keeping the template recap.`);
  setOutput("wrote", "false");
  process.exit(0);
}
if (response.stop_reason === "max_tokens") {
  throw new Error("Recap hit max_tokens before finishing; not writing a partial file.");
}

const text = response.content.find((b) => b.type === "text")?.text;
const parsed = JSON.parse(text);
if (!parsed.headline || !Array.isArray(parsed.paragraphs) || parsed.paragraphs.length === 0) {
  throw new Error(`Unexpected recap shape: ${text?.slice(0, 200)}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(
  outFile,
  JSON.stringify(
    {
      year: season.year,
      week,
      headline: parsed.headline,
      paragraphs: parsed.paragraphs,
      model: response.model,
      generatedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + "\n",
);
console.log(`Wrote ${outFile}: ${parsed.headline}`);
setOutput("wrote", "true");
setOutput("week", String(week));
