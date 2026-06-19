import { mapSleeperToFantasyCalc } from "./playerValues";
import {
  getAvatarFromTeamManagers,
  getTeamNameFromTeamManagers,
} from "./universalFunctions";

// ─────────────────────────────────────────────────────────────────────────────
// "Best Waiver Wire Pickups of All Time"
//
// REAL DATA ONLY. Every gem is a real waiver/free-agent ADD (digested from
// Sleeper transactions across all seasons) joined to a REAL current dynasty
// value from FantasyCalc. Nothing is fabricated — if we can't resolve a real
// current value for a real add, the player is dropped entirely.
//
// Digested-transaction shape used (from leagueTransactions.js):
//   transaction = { id, date, season, type: "waiver"|"trade", rosters:[...], moves:[...] }
//   A waiver/FA pickup is a move column of:  { type: "Added", player, bid }
//   `bid` is the FAAB amount (transaction.settings.waiver_bid); for a pure
//   free-agent add it is undefined/0. The move is a sparse array indexed by the
//   adder's position in transaction.rosters, so the index of the "Added" column
//   maps back to a rosterID via transaction.rosters[index].
// ─────────────────────────────────────────────────────────────────────────────

const HOWMANY_GEMS = 25;
const HOWMANY_GOT_AWAY = 8;

const QUESTION = "managers/question.jpg";

/**
 * Build the set of player IDs currently rostered, mapped to the rosterID that
 * owns them now (for ownership / "got away" logic).
 * @param {Object} rosters - { rosters: { [rosterID]: { players:[...] } }, ... }
 * @returns {Object} { [playerID]: rosterID }
 */
const buildCurrentOwners = (rosters) => {
  const owners = {};
  const byId = rosters?.rosters;
  if (!byId || typeof byId !== "object") return owners;
  for (const rosterID in byId) {
    const roster = byId[rosterID];
    const players = roster?.players;
    if (!Array.isArray(players)) continue;
    for (const pid of players) {
      if (pid == null) continue;
      // first owner found wins (a player can only be on one roster)
      owners[String(pid)] = String(rosterID);
    }
  }
  return owners;
};

/**
 * Pull every "Added" move out of a digested waiver transaction.
 * @returns {Array<{playerID, adderRosterID, season, date, faab}>}
 */
const extractAdds = (transaction) => {
  const out = [];
  if (!transaction || transaction.type !== "waiver") return out;
  const moves = transaction.moves;
  const rosters = transaction.rosters;
  if (!Array.isArray(moves) || !Array.isArray(rosters)) return out;

  for (const move of moves) {
    if (!Array.isArray(move)) continue;
    for (let i = 0; i < move.length; i++) {
      const col = move[i];
      if (!col || col.type !== "Added" || !col.player) continue;
      const adderRosterID = rosters[i];
      if (adderRosterID == null) continue;
      let faab = col.bid;
      if (typeof faab !== "number" || isNaN(faab) || faab < 0) faab = 0;
      out.push({
        playerID: String(col.player),
        adderRosterID: String(adderRosterID),
        season: transaction.season,
        date: transaction.date,
        faab,
      });
    }
  }
  return out;
};

/**
 * Resolve the adder's manager name + avatar using the season of the add (the
 * rosterID↔manager mapping can change year to year). Falls back gracefully.
 * @returns {{name: string, avatar: string}}
 */
const resolveManager = (leagueTeamManagers, rosterID, season) => {
  let name = "Unknown Team";
  let avatar = QUESTION;
  if (!leagueTeamManagers?.teamManagersMap) return { name, avatar };

  // The transaction season may not have a converted-over map yet (issue #206);
  // nudge the year the same way digestTransactions does.
  let year = season;
  if (year && !leagueTeamManagers.teamManagersMap[year]) {
    year--;
    if (!leagueTeamManagers.teamManagersMap[year]) {
      year += 2;
    }
  }
  if (!year || !leagueTeamManagers.teamManagersMap[year]) {
    year = leagueTeamManagers.currentSeason;
  }
  if (!leagueTeamManagers.teamManagersMap[year]?.[rosterID]) {
    return { name, avatar };
  }

  try {
    name =
      getTeamNameFromTeamManagers(leagueTeamManagers, rosterID, year) || name;
  } catch (err) {
    /* fail soft */
  }
  try {
    avatar =
      getAvatarFromTeamManagers(leagueTeamManagers, rosterID, year) || QUESTION;
  } catch (err) {
    /* fail soft */
  }
  return { name, avatar };
};

/**
 * Compute the best waiver/FA pickups of all time, ranked by CURRENT dynasty
 * value, plus a "Ones That Got Away" callout. Pure — does no fetching.
 *
 * @param {Object} args
 * @param {Array}  args.transactionsData   - digested transactions (all seasons)
 * @param {Object} args.playerValues       - FantasyCalc values lookup
 * @param {Object} args.playersInfo        - Sleeper player dictionary
 * @param {Object} args.rosters            - current rosters ({rosters:{byId}})
 * @param {Object} args.leagueTeamManagers - roster↔manager mapping per year
 * @returns {{gems: Array, gotAway: Array}}
 */
export const getWaiverGems = ({
  transactionsData,
  playerValues,
  playersInfo,
  rosters,
  leagueTeamManagers,
} = {}) => {
  const empty = { gems: [], gotAway: [] };
  if (!Array.isArray(transactionsData) || !playerValues || !playersInfo) {
    return empty;
  }

  const currentOwners = buildCurrentOwners(rosters);

  // Collect every waiver/FA add, grouped by player, keeping only those with a
  // real, positive current value.
  const byPlayer = {};

  for (const transaction of transactionsData) {
    const adds = extractAdds(transaction);
    for (const add of adds) {
      const val = mapSleeperToFantasyCalc(
        add.playerID,
        playersInfo,
        playerValues,
      );
      // Drop players with no/zero current value — a pickup of a now-worthless
      // player isn't a gem.
      const currentValue = val?.value;
      if (typeof currentValue !== "number" || currentValue <= 0) continue;

      const info = playersInfo[add.playerID];
      const name =
        val.name ||
        (info ? `${info.fn ?? ""} ${info.ln ?? ""}`.trim() : "") ||
        "Unknown Player";
      const position = val.position || info?.pos || "";
      const nflTeam = val.team || info?.t || "";

      if (!byPlayer[add.playerID]) byPlayer[add.playerID] = [];
      byPlayer[add.playerID].push({
        ...add,
        currentValue: Math.round(currentValue),
        name,
        position,
        nflTeam,
      });
    }
  }

  // DEDUPE: one entry per player. Prefer the add by the player's CURRENT owner
  // if that owner acquired him via waiver (the gem they're actively riding);
  // otherwise the EARLIEST waiver add (who first plucked this gem).
  const dateKey = (d) => {
    const t = Date.parse(d);
    return isNaN(t) ? Infinity : t;
  };

  const entries = [];
  for (const playerID in byPlayer) {
    const adds = byPlayer[playerID];
    const currentOwnerRosterID = currentOwners[playerID]; // may be undefined

    let chosen = null;
    if (currentOwnerRosterID) {
      // earliest add by the current owner, if any
      const ownerAdds = adds
        .filter((a) => a.adderRosterID === currentOwnerRosterID)
        .sort((a, b) => dateKey(a.date) - dateKey(b.date));
      if (ownerAdds.length) chosen = ownerAdds[0];
    }
    if (!chosen) {
      // earliest waiver add overall (who first plucked this gem)
      chosen = [...adds].sort((a, b) => dateKey(a.date) - dateKey(b.date))[0];
    }
    if (!chosen) continue;

    // Ownership: kept = the chosen add's adder still rosters the player now.
    const kept = currentOwnerRosterID === chosen.adderRosterID;

    const manager = resolveManager(
      leagueTeamManagers,
      chosen.adderRosterID,
      chosen.season,
    );

    entries.push({
      playerID,
      name: chosen.name,
      position: chosen.position,
      nflTeam: chosen.nflTeam,
      currentValue: chosen.currentValue,
      faab: chosen.faab,
      season: chosen.season,
      date: chosen.date,
      adderRosterID: chosen.adderRosterID,
      manager,
      kept,
    });
  }

  entries.sort((a, b) => b.currentValue - a.currentValue);

  const gems = entries.slice(0, HOWMANY_GEMS);
  const gotAway = entries.filter((e) => !e.kept).slice(0, HOWMANY_GOT_AWAY);

  return { gems, gotAway };
};
