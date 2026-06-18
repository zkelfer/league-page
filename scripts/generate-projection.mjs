#!/usr/bin/env node
// ============================================================================
// Regenerate src/lib/data/projected-2026.json — the FOR-FUN 2026 projection.
//
//   npm run projection:generate
//
// Blends FantasyCalc dynasty values + Sleeper 2026 season projections + the
// committed Kaggle ECR draft rankings, runs the deterministic engine, then
// bakes storylines/awards/narratives. Set ANTHROPIC_API_KEY to get AI-written
// narratives (Bill Simmons × PFT Commenter × Monday Morning QB); without it,
// in-voice deterministic templates are used. Run this manually before a season.
// ============================================================================

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { buildProjectionJSON } from "../src/lib/utils/projection/pipeline.js";
import { leagueID } from "../src/lib/utils/leagueInfo.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) =>
  existsSync(resolve(root, rel))
    ? readFileSync(resolve(root, rel), "utf8")
    : "";

const ecrCsv = read("src/lib/data/sources/draft-rankings-2026.csv");
const maddenCsv = read("src/lib/data/sources/madden-26-ratings.csv");
const overrideCsv = read("static/projections-2026.csv"); // optional manual override

const proj = await buildProjectionJSON({
  leagueId: leagueID,
  apiKey: process.env.ANTHROPIC_API_KEY,
  ecrCsv,
  maddenCsv,
  overrideCsv,
  log: (m) => console.log("  " + m),
});

const out = resolve(root, "src/lib/data/projected-2026.json");
writeFileSync(out, JSON.stringify(proj, null, 2));

const champ = (rid) =>
  proj.rosters.find((r) => r.rosterId === rid)?.teamName || `Team ${rid}`;
console.log("\nwrote src/lib/data/projected-2026.json");
console.log(`  ranking source: ${proj.meta.rankingSource}`);
console.log(
  `  rosters: ${proj.rosters.length} | scenarios: ${proj.scenarios.length}`,
);
for (const s of proj.scenarios)
  console.log(
    `  [${s.label}] champ ${champ(s.bracket.champion)} | toilet ${champ(s.toiletBowl.champion)}`,
  );
