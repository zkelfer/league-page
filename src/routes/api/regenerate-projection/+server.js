// Dev-only endpoint: regenerate the FOR-FUN 2026 projection JSON on demand.
// Gated behind `dev` — returns 403 in production (the committed JSON is the
// source of truth there; a read-only serverless FS can't write it anyway).
import { json, error } from "@sveltejs/kit";
import { dev } from "$app/environment";
import { env } from "$env/dynamic/private";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { buildProjectionJSON } from "$lib/utils/projection/pipeline.js";
import { leagueID } from "$lib/utils/leagueInfo.js";

const read = (rel) =>
  existsSync(resolve(process.cwd(), rel))
    ? readFileSync(resolve(process.cwd(), rel), "utf8")
    : "";

export async function POST() {
  if (!dev)
    throw error(403, "Projection regeneration is only available in dev.");
  try {
    const proj = await buildProjectionJSON({
      leagueId: leagueID,
      apiKey: env.ANTHROPIC_API_KEY,
      ecrCsv: read("src/lib/data/sources/draft-rankings-2026.csv"),
      maddenCsv: read("src/lib/data/sources/madden-26-ratings.csv"),
      overrideCsv: read("static/projections-2026.csv"),
    });
    writeFileSync(
      resolve(process.cwd(), "src/lib/data/projected-2026.json"),
      JSON.stringify(proj, null, 2),
    );
    return json({
      ok: true,
      generatedAt: proj.meta.generatedAt,
      rankingSource: proj.meta.rankingSource,
      rosters: proj.rosters.length,
      scenarios: proj.scenarios.length,
    });
  } catch (e) {
    return json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}
