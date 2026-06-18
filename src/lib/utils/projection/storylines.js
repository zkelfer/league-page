/**
 * storylines.js — deterministic, in-voice narrative generator for the
 * "2026 Projected Season" for-fun tab.
 *
 * This is the FALLBACK and the source of truth for the output SHAPE. It stands
 * entirely on its own (no network, no SDK, no env). storylinesAI.js wraps an
 * optional Anthropic call around it but always falls back here.
 *
 * ── Voice ──────────────────────────────────────────────────────────────────
 * A single original comedic narrator that blends three flavors WITHOUT ever
 * naming or quoting any real-world pundit, writer, broadcaster, podcast, show,
 * or media brand:
 *   1. Earnest observational-sportswriter cadence (sincere asides, road-trip /
 *      coffee / beer-of-the-week color, corny respect-for-the-game).
 *   2. Lowercase football-guy worship of grit / intangibles / culture / "dad
 *      strength" / compete level; absurd confident takes.
 *   3. Pop-culture-junkie analogies, gleeful overreactions, ranking everything.
 * Everything is hedged as a PROJECTION ("projects to," "on paper," "if the
 * rankings hold," "the simulation says"). PG-13. Playful trash-talk only, using
 * the real team/manager names. Never mean-spirited, never a stated result.
 *
 * ── Grounding (the whole point) ─────────────────────────────────────────────
 * Every claim is anchored in the enriched engine fields:
 *   - roster.drivers: { overallRank, bestRooms[], worstRooms[], injuries[],
 *       byeRisk|null, fragility{score,driver} } with named anchors on each room.
 *   - Each scenario is now ONE DRAWN SIMULATED SEASON ("the Grand Finale"). Its
 *     champion is a real draw from the title distribution (usually the favorite,
 *     sometimes a longshot):
 *       scenario.champion { rosterId, odds (0-1), seed, isUpset (bool) }
 *       - odds  : that team's Monte-Carlo title probability (its own number).
 *       - seed  : the seed it won from in THIS run's bracket.
 *       - isUpset: true if it won as a non-1 seed.
 *   - scenario.standings[]: rank/projectedWins/Losses are THIS RUN's finish;
 *       titleOdds/playoffOdds (0-1) are the sim AVERAGES; projectedPF, shotgunWeeks.
 *   - scenario.injuryReport[]: the concrete injuries that happened THIS run, each
 *       with { name, position, rosterId, teamName, managerName, weeksOut (games
 *       missed this run), firstWeek, missRate (0-1 across all sims) }. Different
 *       per timeline, so the 4 scenarios read clearly differently.
 *   - scenario.bracket { seeds, byes, byeTeams, rounds:[[{home,away,winner}]],
 *       champion }: THIS run's actual bracket and path.
 *   - scenario.movers { risers[], fallers[] } each carrying a pre-written
 *       `reason` (often empty in the calm timelines, populated in the wild ones).
 *   - signals.topByPosition { QB,RB,WR,TE: top-3 league-wide with the owner }.
 * We lead each scenario with the Grand Finale champion (framed honestly by odds +
 * isUpset), name the concrete this-run injury (weeksOut/firstWeek), and walk the
 * actual bracket path, so no two scenarios read alike.
 *
 * ── Determinism ─────────────────────────────────────────────────────────────
 * No Math.random / Date.now / new Date(). Any per-team/per-scenario variety is
 * derived from a string hash of stable keys (rosterId, scenario key, card key).
 * Same input → byte-identical output.
 *
 * ── Exports ─────────────────────────────────────────────────────────────────
 *   buildStorylines(proj)          → array of cards
 *       { key, type, title, body }
 *       keys: favorite, sleeper, trouble, strength, weakness, rivalry,
 *             roomSuperlative, injuryRisk, byeLandmine
 *   buildScenarioNarratives(proj)  → returns the scenarios array, each scenario
 *       mutated with { blurb, narrative:{ headline, standings, playoffs, toilet } }.
 *       Each narrative tells the story of THIS drawn season: lead with the Grand
 *       Finale champion + its odds/isUpset, name the concrete this-run injury, walk
 *       the actual bracket path, and close on the projected-last toilet team.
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
  if (!arr || arr.length === 0) return "";
  return arr[hash(seed) % arr.length];
}

// Deterministically pick N DISTINCT elements (best-effort) from a seed string.
// Used so two fragments inside one sentence don't collide.
function pickN(arr, n, seed) {
  if (!arr || arr.length === 0) return [];
  const out = [];
  const used = new Set();
  let i = 0;
  while (out.length < n && out.length < arr.length) {
    const idx = hash(seed + ":" + i) % arr.length;
    if (!used.has(idx)) {
      used.add(idx);
      out.push(arr[idx]);
    }
    i++;
    if (i > arr.length * 4) break;
  }
  return out;
}

const POS_NAME = {
  QB: "quarterback",
  RB: "running back",
  WR: "wide receiver",
  TE: "tight end",
};
const POS_ROOM = {
  QB: "QB room",
  RB: "backfield",
  WR: "receiver corps",
  TE: "tight end room",
};

function rosterById(proj, rosterId) {
  return (proj.rosters || []).find((r) => r.rosterId === rosterId);
}

// Best (rank 1) / worst (rank N) roster for a position, league-wide.
// signals.positionRanks[pos] maps "1".."N" (1=best) → rosterId.
function roomLeaders(proj, pos) {
  const map =
    (proj.signals &&
      proj.signals.positionRanks &&
      proj.signals.positionRanks[pos]) ||
    {};
  const ranks = Object.keys(map)
    .map(Number)
    .sort((a, b) => a - b);
  if (!ranks.length) return { best: null, worst: null };
  const best = rosterById(proj, map[String(ranks[0])]);
  const worst = rosterById(proj, map[String(ranks[ranks.length - 1])]);
  return { best, worst };
}

function teamName(r) {
  return r ? (r.teamName || "").trim() : "a mystery team";
}
function manager(r) {
  return r ? r.managerName : "someone";
}

function record(scn, rosterId) {
  const row = (scn.standings || []).find((s) => s.rosterId === rosterId);
  return row ? `${row.projectedWins}-${row.projectedLosses}` : "?-?";
}
function standRow(scn, rosterId) {
  return (scn.standings || []).find((s) => s.rosterId === rosterId) || null;
}

// 0-1 probability → whole-percent string ("48%"). Clamps and rounds.
function pct01(p) {
  const n = Number(p) || 0;
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
}

// The team the sim projects DEAD LAST (highest rank number in standings).
function lastPlaceRow(scn) {
  const rows = scn.standings || [];
  if (!rows.length) return null;
  return rows.reduce(
    (worst, r) => (!worst || r.rank > worst.rank ? r : worst),
    null,
  );
}

// The closest title-odds challenger to the champ (next-best titleOdds that is
// not the champ). Used so each timeline names its own runner-up threat.
function topChallenger(scn, champRosterId) {
  const rows = (scn.standings || [])
    .filter((s) => s.rosterId !== champRosterId)
    .slice()
    .sort((a, b) => (b.titleOdds || 0) - (a.titleOdds || 0));
  return rows[0] || null;
}

// The best-finishing team in THIS run that missed the playoff bracket. Used for
// "barely missed" color via its (sim-average) playoffOdds. Skips `excludeId` so
// we never name the same team as both the closest threat and the bubble miss.
function firstTeamOutOfPlayoffs(scn, excludeId) {
  const inBracket = new Set((scn.bracket && scn.bracket.seeds) || []);
  const rows = (scn.standings || [])
    .filter((s) => !inBracket.has(s.rosterId) && s.rosterId !== excludeId)
    .slice()
    .sort((a, b) => a.rank - b.rank);
  return rows[0] || null;
}

// Concrete games-missed phrase for a single injury THIS run. weeksOut is the
// real number of games the player missed; 16+ reads as "the whole season."
function weeksOutPhrase(weeksOut) {
  const n = Math.round(Number(weeksOut) || 0);
  if (n <= 0) return "a little time";
  if (n >= 16) return "basically the whole season";
  if (n === 1) return "1 game";
  return `${n} games`;
}

// Round a shotgun-weeks count to one decimal for friendly copy.
function shotguns(n) {
  const v = Number(n) || 0;
  return Math.round(v * 10) / 10;
}

// Format a dynasty value as a friendly "~7.4k" string.
function kval(v) {
  const n = Number(v) || 0;
  if (n >= 1000) return `~${Math.round(n / 100) / 10}k`;
  return `~${Math.round(n)}`;
}

// Pull a roster's drivers safely.
function drivers(r) {
  return (r && r.drivers) || {};
}
function bestRoom(r, i = 0) {
  const d = drivers(r);
  return (d.bestRooms && d.bestRooms[i]) || null;
}
function worstRoom(r, i = 0) {
  const d = drivers(r);
  return (d.worstRooms && d.worstRooms[i]) || null;
}
function anchorName(room) {
  return room && room.anchor && room.anchor.name ? room.anchor.name : null;
}

// Human label for a fragility driver.
const FRAGILITY_LABEL = {
  injuries: "a banged-up core",
  "rb-reliance": "a backfield-or-bust build (lean on the RBs, lean hard)",
  "star-concentration": "a top-heavy, eggs-in-one-basket build",
};
const FRAGILITY_RISK = {
  injuries: "the injury report is already doing the talking",
  "rb-reliance":
    "running back is the most injury-prone position there is, and the season leans on them",
  "star-concentration":
    "one wrong tweak to a centerpiece and the whole projection wobbles",
};

// Likelihood → little aside flavor.
const LIKELIHOOD_ASIDE = {
  Chalk:
    "this is the chalkiest of chalk, the chalk you draw the hopscotch board with",
  Plausible:
    "the kind of Tuesday-afternoon plausible you nod along to over a lukewarm coffee",
  Spicy: "spicy enough that you'd order it medium and still send it back",
  Lottery: "pure Powerball energy, squint and anybody is holding the trophy",
};

/* ─── voice fragment pools (deterministically selected) ─────────────── */

// Earnest observational openers (road-trip / coffee / beer-of-the-week voice).
// Expanded so 4 scenarios x several cards never visibly repeat.
const KING_OPENERS = [
  "Here are a few things I think I think, and the first one is this",
  "I drove four hours through a rainstorm to tell you this",
  "Beer of the week aside, the spreadsheet says",
  "Coffee thought of the morning, I had the dark roast and exactly one idea",
  "Before I sign off for the week",
  "Pull up a stool, because the projection has opinions",
  "Filed this one from a rest-stop parking lot, and here it is",
  "Quick one between meetings, but it matters",
  "Stat I cannot stop chewing on this week",
  "If you only read one line of the sim, make it this one",
];

// Lowercase football-guy intangibles takes. Each is a verb-led predicate
// fragment so it slots grammatically after "that" / "who" / "whoever" / etc.
const PFT_TAKES = [
  "radiates pure dad strength and an elite compete level, folks",
  "oozes the kind of culture you cannot measure",
  "has intangibles off the charts, the kind they do NOT put in the box score",
  "embodies what the league is all about, all grit merchants and lunch-pail guys",
  "plays high-floor, high-character, hat-backwards football",
  "brings real lunch-pail, first-one-in-the-facility energy",
  "wins the toughness battle in the trenches, fundamentally sound, folks",
  "is built on chemistry and locker-room juice you simply cannot quantify",
];

// Pop-culture / sports-movie comparisons for DEPTH / underdog / mid-pack rosters
// (sleeper, trouble, rivalry, weakness). These include "no superstar" framing,
// so do NOT use them on a star-led contender; those use STAR_COMPS below.
const SIMMONS_COMPS = [
  "this is the upset-the-favorite theory waiting to happen",
  "pencil them in like a beloved trilogy sweeping awards season",
  "giving real 'no superstar, all problem' contender vibes",
  "this is the fantasy equivalent of a perfectly cast mid-budget heist movie",
  "this is a sprawling three-hour epic of a roster that somehow keeps its momentum",
  "this is the scrappy ensemble cast that steals the whole movie",
  "this is a cult-classic squad the algorithm keeps recommending for a reason",
  "this is the plucky road team nobody circled and everybody fears by March",
];

// Elite-anchor takes — verb-led predicates ABOUT A STAR PLAYER. Used where the
// subject is a genuine stud, so we never call the league's best player a
// "lunch-pail guy."
const STAR_TAKES = [
  "is a legitimate franchise cornerstone, the kind you build a dynasty around",
  "is a bona fide, first-name-on-the-marquee superstar",
  "is the rare cheat-code talent who can tilt a matchup by himself",
  "is a true alpha, the guy defenses game-plan around and still cannot stop",
  "is blue-chip, A-list, walks-in-and-everybody-notices talent",
  "is the kind of weekly bankable star you set your lineup around without blinking",
];

// Loaded-contender comparisons for a star-led favorite (no "underdog" framing).
const STAR_COMPS = [
  "this is the loaded-roster, championship-or-bust setup everybody else is chasing",
  "you pencil them in like the heavy favorite nobody wanted to draw",
  "this is the superteam the rest of the league is quietly building to beat",
  "this is big-budget blockbuster energy with the expectations to match",
  "this is the best roster on paper, and now it has to go win the thing for real",
  "this is the prestige-drama frontrunner everyone assumes will sweep",
];

// Elite-room takes — verb-led predicates ABOUT A POSITION ROOM, for an elite
// room (strength / room-superlative cards).
const ROOM_ELITE_TAKES = [
  "is flat-out the deepest, scariest room at the position in the league",
  "projects to bully every other lineup at the spot every single week",
  "is a genuine cheat code, stacked with legit every-week talent",
  "is the kind of room that wins you weeks all by itself",
  "is loaded top to bottom, with no soft spot to attack",
  "is a positional mismatch the rest of the field cannot answer",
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
  const runnerUp = sorted[1] || favorite;
  const trouble = sorted[sorted.length - 1];

  // Sleeper: a mid-pack roster (not top 2, not bottom 2) with the best trend
  // momentum. Tie-break deterministically by rosterId.
  const midPack = sorted.slice(2, Math.max(2, sorted.length - 2));
  const trendOf = (r) =>
    (r.topPlayers || []).reduce(
      (sum, p) => sum + (typeof p.trend === "number" ? p.trend : 0),
      0,
    );
  let sleeper = midPack[0] || sorted[Math.floor(sorted.length / 2)] || favorite;
  for (const r of midPack) {
    const t = trendOf(r);
    const best = trendOf(sleeper);
    if (t > best || (t === best && r.rosterId < sleeper.rosterId)) sleeper = r;
  }

  // Strength / weakness: scan all four position rooms, find the single room
  // whose best occupant has the most lopsided edge, and the thinnest room.
  let strengthPos = "QB";
  let strengthRoster = roomLeaders(proj, "QB").best;
  let weaknessPos = "TE";
  let weaknessRoster = roomLeaders(proj, "TE").worst;
  let bestVal = -Infinity;
  let worstVal = Infinity;
  for (const pos of ["QB", "RB", "WR", "TE"]) {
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
    const d = Math.abs(
      (sorted[i].strength || 0) - (sorted[i + 1].strength || 0),
    );
    if (d < gap) {
      gap = d;
      a = sorted[i];
      b = sorted[i + 1];
    }
  }

  // Top trend mover, for color in the sleeper card.
  const topMover =
    (proj.signals &&
      proj.signals.trendLeaders &&
      proj.signals.trendLeaders[0]) ||
    null;
  // Star for the favorite: prefer a player who actually plays the team's best
  // position (so "anchors the backfield" names an RB, not the QB), then fall
  // back to the highest-value top player.
  const favPlayers = favorite.topPlayers || [];
  const topStar =
    favPlayers.find((p) => p.position === favorite.bestPosition) ||
    favPlayers[0];

  const cards = [];

  /* ── favorite: explain WHY they are #1 via their two best rooms + anchors ── */
  {
    const r1 = bestRoom(favorite, 0);
    const r2 = bestRoom(favorite, 1);
    const why1 =
      r1 && anchorName(r1)
        ? `the league's #${r1.rank} ${POS_ROOM[r1.pos] || "room"} behind ${anchorName(r1)}`
        : null;
    const why2 =
      r2 && anchorName(r2)
        ? `#${r2.rank} value at ${POS_NAME[r2.pos] || "a second spot"} (${anchorName(r2)})`
        : null;
    const edge = [why1, why2].filter(Boolean).join(" plus ");
    cards.push({
      key: "favorite",
      type: "Title Favorite",
      title: `${teamName(favorite)} is the team to beat (on paper)`,
      body: `${pick(KING_OPENERS, "fav" + favorite.rosterId)}: ${teamName(
        favorite,
      )} grades out as the No. 1 roster in the whole simulation, and ${manager(
        favorite,
      )} got there ${edge ? `on ${edge}` : "on raw top-end value"}. ${
        topStar
          ? `${topStar.name} ${pick(STAR_TAKES, "favstar" + favorite.rosterId)}, anchoring a ${POS_ROOM[favorite.bestPosition] || "unit"} that projects to be flat-out unfair.`
          : `The roster ${pick(STAR_TAKES, "favstar" + favorite.rosterId)}.`
      } The one nit: ${
        worstRoom(favorite, 0)
          ? `${POS_NAME[worstRoom(favorite, 0).pos] || "one room"} ranks #${worstRoom(favorite, 0).rank}, so it is not airtight.`
          : "no roster is airtight."
      } If the rankings hold, ${pick(STAR_COMPS, "favsim" + favorite.rosterId)}, but a projection is only a movie trailer and we have all been burned by a good trailer.`,
    });
  }

  /* ── sleeper: depth + a real riser, framed off drivers ── */
  {
    const r1 = bestRoom(sleeper, 0);
    const depthLine =
      r1 && anchorName(r1)
        ? `a #${r1.rank} ${POS_ROOM[r1.pos] || "room"} (fronted by ${anchorName(r1)}) the top seeds are sleeping on`
        : "real, unglamorous depth";
    cards.push({
      key: "sleeper",
      type: "Sleeper",
      title: `Don't sleep on ${teamName(sleeper)}`,
      body: `Everybody's projecting the top of the board, but the simulation quietly likes ${teamName(
        sleeper,
      )}. ${manager(sleeper)} is sitting on ${depthLine}${
        topMover && topMover.rosterId === sleeper.rosterId
          ? `, and ${topMover.name} is up ${topMover.trend} on the 30-day trend, a guy who ${pick(PFT_TAKES, "slppft" + sleeper.rosterId)}`
          : `, the kind of construction that ${pick(PFT_TAKES, "slppft" + sleeper.rosterId)}`
      }. ${pick(SIMMONS_COMPS, "slpsim" + sleeper.rosterId)}. On paper this is a sneaky-good outfit; if a couple of bounces go their way, don't say the projection didn't warn you.`,
    });
  }

  /* ── trouble: WHY they are last, citing the worst room + anchor ── */
  {
    const w1 = worstRoom(trouble, 0);
    const w2 = worstRoom(trouble, 1);
    const softspot =
      w1 && anchorName(w1)
        ? `thinnest at ${POS_NAME[w1.pos] || "a key spot"} (${POS_ROOM[w1.pos] || "that room"} ranks #${w1.rank}, leaning on ${anchorName(w1)})`
        : `thinnest at ${POS_NAME[trouble.worstPosition] || "a key spot"}`;
    const secondSoft =
      w2 && anchorName(w2)
        ? ` and not much better at ${POS_NAME[w2.pos] || "another spot"} (#${w2.rank})`
        : "";
    cards.push({
      key: "trouble",
      type: "Team in Trouble",
      title: `${teamName(trouble)} projects to scuffle`,
      body: `${pick(KING_OPENERS, "tbl" + trouble.rosterId)}: the math is not kind to ${teamName(
        trouble,
      )}. ${manager(trouble)} grades out last on overall strength, ${softspot}${secondSoft}, with the simulation slotting them ${pick(
        [
          "into moral-victory season",
          "in the No. 1 pick conversation already",
          "in full rebuild-the-vibes mode",
        ],
        "tblpft" + trouble.rosterId,
      )}. Now, projections are written in pencil, and ${pick(SIMMONS_COMPS, "tblsim" + trouble.rosterId)}, exactly the kind of underdog arc that ruins these predictions. Prove the spreadsheet wrong.`,
    });
  }

  /* ── strength: the single best room league-wide, named anchor + rank ── */
  {
    const strAnchorRoom =
      strengthRoster &&
      (drivers(strengthRoster).bestRooms || []).find(
        (rm) => rm.pos === strengthPos,
      );
    const strAnchor = anchorName(strAnchorRoom);
    cards.push({
      key: "strength",
      type: "Biggest Strength",
      title: `${teamName(strengthRoster)}'s ${POS_ROOM[strengthPos] || "room"} is the league's best`,
      body: `If you're ranking position rooms, and the only honest thing to do is rank everything, the best in the whole league projects to be ${teamName(
        strengthRoster,
      )} at ${POS_NAME[strengthPos] || "that spot"}${strAnchor ? `, headlined by ${strAnchor}` : ""}. ${manager(
        strengthRoster,
      )} built a ${POS_ROOM[strengthPos] || "unit"} that ${pick(ROOM_ELITE_TAKES, "strroom" + (strengthRoster ? strengthRoster.rosterId : 0) + strengthPos)} (${kval(
        bestVal,
      )} in projected value). On paper the simulation just hands them an edge there every single week. Enjoy it while the rankings hold.`,
    });
  }

  /* ── weakness: thinnest room, named anchor (the guy they are stuck with) ── */
  {
    const wkAnchorRoom =
      weaknessRoster &&
      (drivers(weaknessRoster).worstRooms || []).find(
        (rm) => rm.pos === weaknessPos,
      );
    const wkAnchor = anchorName(wkAnchorRoom);
    cards.push({
      key: "weakness",
      type: "Biggest Weakness",
      title: `Thinnest room in the league: ${teamName(weaknessRoster)} at ${weaknessPos}`,
      body: `Every projection has a soft spot, and the league's thinnest projects to be ${teamName(
        weaknessRoster,
      )} at ${POS_NAME[weaknessPos] || "that position"} (dead last, ${kval(worstVal)} in value). ${manager(
        weaknessRoster,
      )} is one tweaked hamstring away from starting a guy off the waiver wire${
        wkAnchor ? `; right now it is ${wkAnchor} and a whole lot of hope` : ""
      }. Nobody back there ${pick(PFT_TAKES, "wkpft" + (weaknessRoster ? weaknessRoster.rosterId : 0) + weaknessPos)}, and you can feel it. ${pick(
        SIMMONS_COMPS,
        "wksim" + (weaknessRoster ? weaknessRoster.rosterId : 0),
      )}. On paper, that is the loose thread the whole sweater hangs on.`,
    });
  }

  /* ── rivalry: closest pair, explain who edges who via bestRooms ── */
  {
    const ra = bestRoom(a, 0);
    const rb = bestRoom(b, 0);
    const aEdge =
      ra && anchorName(ra)
        ? `${manager(a)} leans on a #${ra.rank} ${POS_ROOM[ra.pos] || "room"} (${anchorName(ra)})`
        : `${manager(a)} has the slimmest of edges`;
    const bEdge =
      rb && anchorName(rb)
        ? `${manager(b)} answers with a #${rb.rank} ${POS_ROOM[rb.pos] || "room"} (${anchorName(rb)})`
        : `${manager(b)} is a hair back`;
    cards.push({
      key: "rivalry",
      type: "Projected Rivalry",
      title: `${teamName(a)} vs. ${teamName(b)}: the closest projected race`,
      body: `${pick(KING_OPENERS, "riv" + a.rosterId + b.rosterId)}: the tightest gap in the whole simulation is between ${teamName(
        a,
      )} and ${teamName(b)}, separated by ${kval(gap)} of overall strength. ${aEdge}, while ${bEdge}, basically the same roster wearing different hats. ${pick(
        SIMMONS_COMPS,
        "rivsim" + b.rosterId,
      )}. Circle this one on the projected calendar, because if the rankings hold it decides everything and somebody's getting their heart broken in pencil.`,
    });
  }

  /* ── NEW: rotating positional-room superlative (uses topByPosition so it is
   *    not always WR). Deterministically rotate which position headlines based
   *    on the favorite + runner-up so it varies season to season. ── */
  {
    const tbp = (proj.signals && proj.signals.topByPosition) || {};
    const positions = ["QB", "RB", "WR", "TE"].filter(
      (p) => Array.isArray(tbp[p]) && tbp[p].length,
    );
    let roomCard = null;
    if (positions.length) {
      // Rotate away from the plain "best WR" the strength card may already own:
      // prefer a position whose #1 owner differs from the strength card owner,
      // chosen deterministically off the favorite's rosterId.
      const seedPos =
        positions[
          hash(
            "roomsup" +
              favorite.rosterId +
              (strengthRoster ? strengthRoster.rosterId : 0),
          ) % positions.length
        ];
      let chosenPos = seedPos;
      if (strengthRoster) {
        const alt = positions.find(
          (p) => tbp[p][0] && tbp[p][0].rosterId !== strengthRoster.rosterId,
        );
        // Only switch if the seed landed on the same room the strength card used.
        const seedOwner = tbp[seedPos][0] && tbp[seedPos][0].rosterId;
        if (
          seedPos === strengthPos &&
          seedOwner === strengthRoster.rosterId &&
          alt
        ) {
          chosenPos = alt;
        }
      }
      const top3 = tbp[chosenPos];
      const owner = rosterById(proj, top3[0].rosterId);
      const ownerRank =
        owner && owner.positionRanks ? owner.positionRanks[chosenPos] : null;
      const names = top3.map((p) => p.name);
      roomCard = {
        key: "roomSuperlative",
        type: `Best ${chosenPos} Room`,
        title: `${teamName(owner)} owns the league's top ${chosenPos} in ${top3[0].name}`,
        body: `Ranking every ${POS_NAME[chosenPos] || "spot"} in the league, because we rank everything, the #1 name is ${top3[0].name} (${kval(
          top3[0].value,
        )}), and ${manager(owner)} has him. ${
          ownerRank
            ? `${teamName(owner)}'s ${POS_ROOM[chosenPos] || "room"} grades #${ownerRank} of the field, `
            : ""
        }with ${names[1] || "depth"}${names[2] ? ` and ${names[2]}` : ""} not far behind on the leaguewide board. That room ${pick(
          ROOM_ELITE_TAKES,
          "roomsuptake" + top3[0].rosterId + chosenPos,
        )}; on paper it is the matchup edge ${manager(owner)} cashes every week the rankings hold.`,
      };
    }
    if (roomCard) cards.push(roomCard);
  }

  /* ── NEW: injury risk / highest floor risk. Now grounded in the SIM's own
   *    injuryReport: find the star the simulation hurts most often (highest
   *    missRate across all scenarios) and build the card around that team. Fall
   *    back to the fragility read only if no injuryReport exists. ── */
  {
    // Scan every scenario's injuryReport for the single hardest-bitten star.
    let worstInj = null;
    for (const scn of proj.scenarios || []) {
      for (const inj of scn.injuryReport || []) {
        const rate = Number(inj.missRate) || 0;
        if (!worstInj || rate > worstInj.missRate) {
          worstInj = { ...inj, missRate: rate };
        }
      }
    }

    if (worstInj) {
      const r = rosterById(proj, worstInj.rosterId) || {
        teamName: worstInj.teamName,
        managerName: worstInj.managerName,
        rosterId: worstInj.rosterId,
      };
      cards.push({
        key: "injuryRisk",
        type: "Highest Floor Risk",
        title: `${teamName(r)} is the injury bug's first RSVP`,
        body: `${pick(KING_OPENERS, "inj" + worstInj.rosterId)}: across the thousands of simulated seasons, the name the injury bug keeps circling is ${worstInj.name} (${worstInj.position}, ${teamName(
          r,
        )}). The sim has him missing 3-plus games in about ${pct01(
          worstInj.missRate,
        )} of runs, and a build that leans on him feels every absence. ${manager(
          r,
        )} ${pick(PFT_TAKES, "injpft" + worstInj.rosterId)}, which is great right up until availability becomes the best ability. It is only a projection, but on paper this is the roster holding its breath.`,
      });
    } else {
      // No sim injury data: fall back to the fragility-driver framing.
      let frag = null;
      for (const r of rosters) {
        const score =
          (drivers(r).fragility && drivers(r).fragility.score) ||
          r.fragility ||
          0;
        if (!frag || score > frag._score) frag = { r, _score: score };
      }
      if (frag) {
        const r = frag.r;
        const d = drivers(r);
        const fragDriver =
          (d.fragility && d.fragility.driver) || "star-concentration";
        const topRoom = bestRoom(r, 0);
        const anchor = anchorName(topRoom);
        const pctVal = Math.round((frag._score || 0) * 100);
        cards.push({
          key: "injuryRisk",
          type: "Highest Floor Risk",
          title: `${teamName(r)} is the injury bug's first RSVP`,
          body: `${pick(KING_OPENERS, "inj" + r.rosterId)}: of everyone in the field, ${teamName(
            r,
          )} projects as the shakiest if luck turns. It is ${FRAGILITY_LABEL[fragDriver] || "a top-heavy build"}: ${FRAGILITY_RISK[fragDriver] || "one wrong tweak and it wobbles"}${
            anchor ? `, and so much rides on ${anchor}` : ""
          }. The sim pegs the fragility at ${pctVal}%. ${manager(
            r,
          )} ${pick(PFT_TAKES, "injpft" + r.rosterId)}, which is great until availability becomes the best ability. It is only a projection, but on paper this is the roster holding its breath.`,
        });
      }
    }
  }

  /* ── NEW: bye-week landmine — worst byeRisk in the field. Be SPECIFIC
   *    (week + named studs + value) or stay SILENT (no byeRisk data). ── */
  {
    let worstBye = null;
    for (const r of rosters) {
      const br = drivers(r).byeRisk;
      if (br && (br.lostValue || 0) > 0) {
        if (!worstBye || (br.lostValue || 0) > (worstBye.br.lostValue || 0)) {
          worstBye = { r, br };
        }
      }
    }
    if (worstBye) {
      const r = worstBye.r;
      const br = worstBye.br;
      const sitters = (br.players || [])
        .slice(0, 3)
        .map((p) => p.name)
        .filter(Boolean);
      const sitList =
        sitters.length === 1
          ? sitters[0]
          : sitters.length === 2
            ? `${sitters[0]} and ${sitters[1]}`
            : sitters.slice(0, -1).join(", ") +
              `, and ${sitters[sitters.length - 1]}`;
      cards.push({
        key: "byeLandmine",
        type: "Bye-Week Landmine",
        title: `${teamName(r)}'s Week ${br.week} bye is a roster-wide gut punch`,
        body: `${pick(KING_OPENERS, "bye" + r.rosterId)}: mark Week ${br.week} on the projected calendar, because that is when ${teamName(
          r,
        )} gets gutted. The bye sits ${sitList || "multiple starters"}, roughly ${kval(
          br.lostValue,
        )} of weekly value parked on the couch at once. ${manager(
          r,
        )} can sub a flex, sure, but you cannot sub the spine of a lineup. On paper, that one week could swing a playoff seed all by itself.`,
      });
    }
    // If no roster reports a byeRisk, we stay SILENT (no bye card) by design.
  }

  return cards;
}

/* ──────────────────── per-scenario narratives ────────────────────── */

// Per-scenario flavor of "what this drawn season assumed," keyed off the
// archetype (scn.key) so each reads differently. No raw multipliers, just vibe.
// Phrased as "with ___" clauses so the standings line reads cleanly.
const TIMELINE_FRAME = {
  likely: "a healthy season and the rankings basically holding",
  realistic: "normal week-to-week swings and the usual run of injury luck",
  chaotic: "the injury bug sinking its teeth into the stars",
  madness: "the volume knob snapped clean off and the whole field bunched up",
};

export function buildScenarioNarratives(proj) {
  const scenarios = proj.scenarios || [];

  for (const scn of scenarios) {
    const seed = scn.key || "scn";
    const champObj = scn.champion || {};
    // This scenario IS one drawn simulated season. champion is the Grand Finale
    // winner of THIS run; odds is its own Monte-Carlo title probability;
    // isUpset = it won as a non-1 seed. bracket.champion agrees.
    const champ = rosterById(proj, champObj.rosterId);
    const bracketChamp =
      rosterById(proj, scn.bracket && scn.bracket.champion) || champ;
    const champOdds = pct01(champObj.odds);
    const isUpset = !!champObj.isUpset;
    const champSeed = Number(champObj.seed) || 0;

    const toiletChamp = rosterById(
      proj,
      scn.toiletBowl && scn.toiletBowl.champion,
    );
    const seeds = (scn.bracket && scn.bracket.seeds) || [];
    const seedNum =
      champSeed ||
      (bracketChamp ? seeds.indexOf(bracketChamp.rosterId) + 1 : 0);

    // The pre-season title favorite (highest sim-average titleOdds), so we can
    // say who "should" have won when the Grand Finale broke an upset.
    const favRow = (scn.standings || [])
      .slice()
      .sort((a, b) => (b.titleOdds || 0) - (a.titleOdds || 0))[0];
    const favR = favRow ? rosterById(proj, favRow.rosterId) : null;

    // The closest title-odds threat to the drawn champ, and the dead-last team.
    const challenger = champ ? topChallenger(scn, champ.rosterId) : null;
    const challengerR = challenger
      ? rosterById(proj, challenger.rosterId)
      : null;
    const lastRow = lastPlaceRow(scn);
    const lastR = lastRow ? rosterById(proj, lastRow.rosterId) : null;

    // Who barely missed the playoffs this run (best finisher left out), for
    // color. Exclude the challenger so we never name the same team twice.
    const missedRow = firstTeamOutOfPlayoffs(
      scn,
      challengerR ? challengerR.rosterId : null,
    );
    const missedR = missedRow ? rosterById(proj, missedRow.rosterId) : null;

    // The biggest concrete injury THIS run (most games actually missed).
    const report = (scn.injuryReport || [])
      .slice()
      .sort((a, b) => (b.weeksOut || 0) - (a.weeksOut || 0));
    const topInj = report[0]
      ? { ...report[0], r: rosterById(proj, report[0].rosterId) }
      : null;

    // ── blurb (one snappy line): lead with the Grand Finale champ + framing. ──
    const blurbFrame = isUpset
      ? `crashes the party as the ${ordinal(seedNum || champSeed || 0)} seed, a ${champOdds} long shot that actually happened in this run`
      : `holds serve as the ${champOdds} favorite`;
    scn.blurb = `${scn.label}: ${teamName(
      champ,
    )} ${blurbFrame}, with ${teamName(challengerR)} the closest thing to a threat and ${teamName(
      lastR || toiletChamp,
    )} parked in the basement. ${LIKELIHOOD_ASIDE[scn.likelihood] || "built on nothing but rankings and chaos"}.`;

    // ── headline: the Grand Finale result, framed honestly. ──
    const headline = isUpset
      ? `${teamName(champ)} crashes the party as the ${ordinal(seedNum || 0)} seed (${champOdds} long shot) in the ${scn.likelihood} timeline`
      : `${teamName(champ)} holds serve as the ${champOdds} favorite in the ${scn.likelihood} timeline (${scn.tag})`;

    // ── standings narrative: tell THIS run's season — concrete finish, the
    //    biggest real injury (weeksOut/firstWeek), who barely missed. Each
    //    archetype frames the chaos level differently. ──
    const champRoom = champ ? bestRoom(champ, 0) : null;
    const champWhyRoom =
      champRoom && anchorName(champRoom)
        ? `the league's #${champRoom.rank} ${POS_ROOM[champRoom.pos] || "room"} behind ${anchorName(champRoom)}`
        : "raw top-end value";
    const challengerOdds = challenger ? pct01(challenger.titleOdds) : null;
    const challengerWho =
      challengerR && challengerOdds
        ? `${teamName(challengerR)} (${record(scn, challengerR.rosterId)}, ${challengerOdds} to win it across the sims)`
        : "nobody close";
    const missedWho =
      missedR && missedRow
        ? `${teamName(missedR)} finishes ${record(scn, missedR.rosterId)} and is the team that barely misses the bracket (only a ${pct01(
            missedRow.playoffOdds,
          )} playoff team across the sims, so it stings)`
        : "somebody on the bubble misses by a game";
    // The concrete this-run injury sentence, named with real games missed.
    const injConcrete =
      topInj && topInj.r && Number(topInj.weeksOut) > 0
        ? `${topInj.name} blew out in Week ${topInj.firstWeek} and missed ${weeksOutPhrase(
            topInj.weeksOut,
          )}, and ${teamName(topInj.r)} felt it`
        : "the field stayed mostly healthy";
    // Light across-sims context (kept as flavor, not the headline).
    const injContext =
      topInj && Number(topInj.missRate) > 0
        ? ` (the sim loses him for chunks of seasons in about ${pct01(topInj.missRate)} of runs, so this one was always lurking)`
        : "";

    const finaleLead = isUpset
      ? `${pick(KING_OPENERS, "st" + seed)}: this is the one drawn season where ${teamName(
          champ,
        )} crashed the party as the ${ordinal(seedNum || 0)} seed, a ${champOdds} long shot that actually happened in this run.`
      : `${pick(KING_OPENERS, "st" + seed)}: in this drawn season ${teamName(
          champ,
        )} held serve as the ${champOdds} favorite, exactly the chalk the sim expected, built on ${champWhyRoom}.`;

    const favNote =
      isUpset && favR && favR.rosterId !== champObj.rosterId
        ? ` On paper ${teamName(favR)} was the favorite (${pct01(
            favRow.titleOdds,
          )} across the sims), but this is the timeline where the math did not hold.`
        : "";

    let standings;
    if (seed === "likely") {
      standings = `${finaleLead}${favNote} With ${TIMELINE_FRAME[seed]}, ${injConcrete}${injContext}. ${challengerWho} was the only one within shouting distance, and behind them ${missedWho}. Nothing exotic, just the season the sim drew.`;
    } else if (seed === "realistic") {
      standings = `${finaleLead}${favNote} With ${TIMELINE_FRAME[seed]}, ${injConcrete}${injContext}, which is exactly how a contender's seeding swings. ${challengerWho.charAt(0).toUpperCase() + challengerWho.slice(1)} hung around, and ${missedWho}. Small swings, big seeding consequences.`;
    } else if (seed === "chaotic") {
      standings = `${finaleLead}${favNote} This is the timeline with ${TIMELINE_FRAME[seed]}: ${injConcrete}${injContext}, the kind of absence that reshuffles a bracket. ${challengerWho.charAt(0).toUpperCase() + challengerWho.slice(1)} closed the gap as the depth teams got rewarded, while ${missedWho}. Healthy rooms survived; the banged-up ones did not.`;
    } else {
      standings = `${finaleLead}${favNote} With ${TIMELINE_FRAME[seed]}, seeding was basically a coin tournament. ${injConcrete}${injContext}, ${challengerWho} stayed in earshot, and ${missedWho}. Squint and any of these names is holding the trophy; that is the whole point of this one.`;
    }

    // ── playoffs narrative: THIS run's actual bracket path, framed as a
    //    single-elim coin flip with the champ's odds. ──
    const bcRoom = bracketChamp ? bestRoom(bracketChamp, 0) : null;
    const bcWhy =
      bcRoom && anchorName(bcRoom)
        ? `their #${bcRoom.rank} ${POS_ROOM[bcRoom.pos] || "room"} (${anchorName(bcRoom)})`
        : "top-end talent";
    // Bracket path: the opponents the champ actually beat, in order.
    const rounds = (scn.bracket && scn.bracket.rounds) || [];
    const champId = bracketChamp ? bracketChamp.rosterId : null;
    const beaten = [];
    for (const rnd of rounds) {
      for (const g of rnd || []) {
        if (g.winner === champId) {
          const oppId = g.home === champId ? g.away : g.home;
          const opp = rosterById(proj, oppId);
          if (opp) beaten.push(teamName(opp));
        }
      }
    }
    const pathNote =
      beaten.length >= 2
        ? ` past ${beaten.slice(0, -1).join(", ")} and ${beaten[beaten.length - 1]}`
        : beaten.length === 1
          ? ` past ${beaten[0]}`
          : "";
    // The top seed that did NOT win it (an upset the champ pulled off), for color.
    const topSeedR = rosterById(proj, seeds[0]);
    const upsetNote =
      isUpset && topSeedR && topSeedR.rosterId !== champId
        ? ` In a single-elim bracket the ${ordinal(seedNum || 0)} seed only has to get hot once, and this run is the one where they did, with the top-seeded ${teamName(
            topSeedR,
          )} left holding the bag.`
        : ` As the ${ordinal(seedNum || 0)} seed they were supposed to be here, and a single-elim bracket let them finish the job.`;
    const reaction = pick(
      [
        "gets to act like they planned it all along",
        "will absolutely take a victory lap",
        "earns bragging rights they will never shut up about",
        "deserves the parade, pencil or not",
      ],
      "po" + seed + (champId || 0) + seedNum,
    );
    const champComp = bracketChamp
      ? isUpset
        ? pick(SIMMONS_COMPS, "posim" + seed + (champId || 0) + seedNum)
        : pick(STAR_COMPS, "pocomp" + seed + (champId || 0))
      : "";
    const playoffs = `Projected bracket: a single-elimination coin flip, and in this drawn season ${teamName(
      bracketChamp,
    )} won it all, riding ${bcWhy} to the trophy${pathNote}.${upsetNote} ${manager(
      bracketChamp,
    )} ${reaction}, and honestly ${champComp}. It is one draw from a title distribution where that result hits about ${champOdds} of the time, so pencil it in the way you'd pencil in a sequel that has not been filmed yet.`;

    // ── toilet narrative: the projected dead-last team + their shotgun count. ──
    const toiletWorst = toiletChamp ? worstRoom(toiletChamp, 0) : null;
    const toiletWhy =
      toiletWorst && anchorName(toiletWorst)
        ? ` It starts up front at ${POS_NAME[toiletWorst.pos] || "a thin spot"}, where ${anchorName(toiletWorst)} is asked to carry a #${toiletWorst.rank} room.`
        : "";
    const toiletRow = toiletChamp ? standRow(scn, toiletChamp.rosterId) : null;
    const toiletShots = toiletRow ? shotguns(toiletRow.shotgunWeeks) : 0;
    const toilet = `And down in the sewer, ${teamName(
      toiletChamp,
    )} "wins" the Toilet Bowl in this run, dead last at ${
      toiletChamp ? record(scn, toiletChamp.rosterId) : "?-?"
    } and posting the weekly low ${toiletShots} times, pure punishment-seat behavior (no draft reward, just shame).${toiletWhy} ${manager(
      toiletChamp,
    )} radiates the kind of compete level you cannot measure, just pointed entirely in the wrong direction. The sim believes in you the way I believe in a gas-station breakfast burrito: it is going to happen, and we are all a little nervous. It is only a projection, but somebody's gotta hold the plunger.`;

    scn.narrative = { headline, standings, playoffs, toilet };
  }

  return scenarios;
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
