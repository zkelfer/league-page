// ============================================================================
// 2026 Projection — multi-source ranking AGGREGATION (PURE).
//
// Blends up to three independent, free, key-less sources into one composite
// per-player value that feeds the projection engine:
//   1. FantasyCalc dynasty values (a real-trade market aggregate, calibrated to
//      this league's format) + 30-day trend
//   2. Sleeper's own 2026 season projection (summed projected fantasy points)
//   3. Expert consensus 2026 draft rankings (Kaggle ECR — inverted AVG rank)
//
// Each source is z-scored across the valued population, blended by RENORMALIZED
// weight (a player missing from a source is scored only on the sources it has,
// never penalized), then re-scaled back into FantasyCalc value units so the
// engine's strength math and the displayed player "value" numbers stay in
// familiar dynasty-value range. A committed override CSV (loadCsvValues) still
// wins outright on top of the blend.
//
// No fetching, no SvelteKit deps, deterministic: same inputs → same output.
// ============================================================================

export const normalizeName = (name) =>
  (name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/jr$|sr$|ii$|iii$|iv$|v$/g, "");

const meanStd = (arr) => {
  const xs = arr.filter((x) => typeof x === "number" && isFinite(x));
  if (xs.length === 0) return { mean: 0, std: 0, n: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length;
  return { mean, std: Math.sqrt(variance), n: xs.length };
};

/**
 * Blend FantasyCalc values with Sleeper season projections.
 *
 * @param {Array}  fantasyCalc  raw FantasyCalc /values/current rows
 *                              [{ value, trend30Day, player:{ name, position, sleeperId } }]
 * @param {Object} seasonProj   { [sleeperPlayerId]: totalProjectedPoints }
 * @param {Object} ecr          { [normalizedName]: avgDraftRank }  (lower = better)
 * @param {Object} [weights]    { fc, proj, ecr } — defaults { fc: 0.5, proj: 0.3, ecr: 0.2 }
 * @returns {{ playerValues: Object, meta: Object }}
 *          playerValues keyed by `sleeper_<id>` AND normalizedName →
 *          { value, trend30Day, name, position, sleeperId, sources }
 */
export function aggregateValues({
  fantasyCalc = [],
  seasonProj = {},
  ecr = {},
  weights,
} = {}) {
  const w = { fc: 0.5, proj: 0.3, ecr: 0.2, ...(weights || {}) };
  const hasEcr = ecr && Object.keys(ecr).length > 0;

  // population stats (each computed over the players that actually carry the
  // signal, so the z-scores are comparable across sources)
  const fcStats = meanStd(fantasyCalc.map((p) => p.value));
  const projForStats = [];
  const ecrForStats = [];
  for (const p of fantasyCalc) {
    const sid =
      p.player && p.player.sleeperId != null
        ? String(p.player.sleeperId)
        : null;
    const sp = sid != null ? seasonProj[sid] : null;
    if (typeof sp === "number" && isFinite(sp)) projForStats.push(sp);
    const rk =
      p.player && p.player.name ? ecr[normalizeName(p.player.name)] : null;
    if (typeof rk === "number" && isFinite(rk)) ecrForStats.push(rk);
  }
  const spStats = meanStd(projForStats);
  const ecrStats = meanStd(ecrForStats);

  const playerValues = {};
  let three = 0,
    two = 0,
    one = 0;

  for (const p of fantasyCalc) {
    const player = p.player || {};
    const sleeperId =
      player.sleeperId != null ? String(player.sleeperId) : null;
    const fcVal = typeof p.value === "number" ? p.value : 0;

    // gather available (z, weight) pairs and renormalize over what's present
    const parts = [];
    parts.push([
      fcStats.std > 0 ? (fcVal - fcStats.mean) / fcStats.std : 0,
      w.fc,
    ]);
    const sources = ["fantasycalc"];

    const sp = sleeperId != null ? seasonProj[sleeperId] : null;
    if (typeof sp === "number" && isFinite(sp) && spStats.std > 0) {
      parts.push([(sp - spStats.mean) / spStats.std, w.proj]);
      sources.push("sleeper");
    }
    const rk = player.name && hasEcr ? ecr[normalizeName(player.name)] : null;
    if (typeof rk === "number" && isFinite(rk) && ecrStats.std > 0) {
      // invert: a BETTER (lower) draft rank → HIGHER z
      parts.push([-((rk - ecrStats.mean) / ecrStats.std), w.ecr]);
      sources.push("ecr");
    }

    const wsum = parts.reduce((a, [, wt]) => a + wt, 0) || 1;
    const z = parts.reduce((a, [zi, wt]) => a + zi * wt, 0) / wsum;

    if (sources.length === 3) three++;
    else if (sources.length === 2) two++;
    else one++;

    // re-scale composite z back into FantasyCalc value units
    const value = Math.max(
      1,
      Math.round(fcStats.mean + z * (fcStats.std || 1)),
    );
    const entry = {
      value,
      trend30Day: p.trend30Day,
      name: player.name,
      position: player.position,
      sleeperId,
      ecrRank: typeof rk === "number" && isFinite(rk) ? rk : null,
      sources,
    };
    if (player.name) playerValues[normalizeName(player.name)] = entry;
    if (sleeperId != null) playerValues[`sleeper_${sleeperId}`] = entry;
  }

  return {
    playerValues,
    meta: {
      weights: w,
      fcCount: fcStats.n,
      projCovered: spStats.n,
      ecrCovered: ecrStats.n,
      threeSource: three,
      twoSource: two,
      oneSource: one,
    },
  };
}

/**
 * Parse the Kaggle "Fantasy Football Draft Rankings (2026)" CSV
 * (header: Player Name,Team,POS,BEST,WORST,AVG.,STD.DEV) into
 * { [normalizedName]: avgDraftRank }. Robust to the trailing-dot column names
 * and any "(TEAM)" decoration on names.
 */
export function parseEcr(csvText) {
  if (!csvText || typeof csvText !== "string") return {};
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return {};
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const nameIdx = header.findIndex((h) => h.includes("player") || h === "name");
  const avgIdx = header.findIndex((h) => h.startsWith("avg"));
  if (nameIdx === -1 || avgIdx === -1) return {};
  const out = {};
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",");
    const rawName = (cols[nameIdx] || "").replace(/\(.*?\)/g, "").trim();
    const avg = parseFloat(cols[avgIdx]);
    if (!rawName || !isFinite(avg)) continue;
    out[normalizeName(rawName)] = avg;
  }
  return out;
}

/**
 * Parse the Madden NFL 26 ratings CSV → { [normalizedName]: { inj, age } }.
 * Quote-aware (rows contain a bracketed traits array with commas). We only need
 * the injury rating (higher = more durable) and age for the injury model.
 */
export function parseMadden(csvText) {
  if (!csvText || typeof csvText !== "string") return {};
  const splitRow = (row) => {
    const out = [];
    let cur = "",
      q = false;
    for (const ch of row) {
      if (ch === '"') q = !q;
      else if (ch === "," && !q) {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return {};
  const H = splitRow(lines[0]).map((h) => h.trim().toLowerCase());
  const ni = H.indexOf("name"),
    ii = H.indexOf("injury"),
    ai = H.indexOf("age");
  if (ni === -1 || ii === -1) return {};
  const out = {};
  for (let i = 1; i < lines.length; i++) {
    const r = splitRow(lines[i]);
    const nm = (r[ni] || "").trim();
    const inj = parseFloat(r[ii]);
    if (!nm || !isFinite(inj)) continue;
    out[normalizeName(nm)] = { inj, age: ai !== -1 ? parseFloat(r[ai]) : null };
  }
  return out;
}

/**
 * Parse a committed `static/projections-2026.csv` (header: sleeper_id,name,value)
 * into the { byId, byName } shape the engine applies as a top-priority override.
 * Tolerant of quotes, blank lines, and column reordering by header name.
 */
export function loadCsvValues(csvText) {
  if (!csvText || typeof csvText !== "string") return null;
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return null;

  const splitRow = (row) =>
    row.match(/("([^"]|"")*"|[^,]*)(,|$)/g)
      ? row.split(",").map((c) => c.trim().replace(/^"|"$/g, ""))
      : row.split(",").map((c) => c.trim());

  const header = splitRow(lines[0]).map((h) => h.toLowerCase());
  const idIdx = header.findIndex((h) => h.includes("sleeper") || h === "id");
  const nameIdx = header.findIndex((h) => h.includes("name"));
  const valIdx = header.findIndex(
    (h) => h.includes("value") || h.includes("val"),
  );
  if (valIdx === -1) return null;

  const byId = {},
    byName = {};
  for (let i = 1; i < lines.length; i++) {
    const cols = splitRow(lines[i]);
    const value = parseFloat(cols[valIdx]);
    if (!isFinite(value)) continue;
    if (idIdx !== -1 && cols[idIdx]) byId[String(cols[idIdx]).trim()] = value;
    if (nameIdx !== -1 && cols[nameIdx])
      byName[normalizeName(cols[nameIdx])] = value;
  }
  if (Object.keys(byId).length === 0 && Object.keys(byName).length === 0)
    return null;
  return { byId, byName };
}

export default aggregateValues;
