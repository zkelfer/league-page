import { getSeasonWeeks } from "./seasonWeeks";
import { leagueID } from "#lib/utils/leagueInfo";
import { waitForAll } from "./multiPromise";
import { buildWeeklyRecap, optimalPoints } from "#lib/utils/stats/core.js";

export { optimalPoints };

const fetchTransactions = async (week) => {
  const res = await fetch(`https://api.sleeper.app/v1/league/${leagueID}/transactions/${week}`, {
    compress: true,
  }).catch((err) => {
    console.error(err);
  });
  if (!res?.ok) return [];
  return (await res.json().catch(() => [])) || [];
};

/**
 * Everything the weekly recap page needs for one completed week (see
 * buildWeeklyRecap in stats/core.js for the math).
 * @param {number} [requestedWeek] defaults to the latest completed week
 * @param {object} playersInfo player dictionary from loadPlayers (fn, ln, pos, t)
 */
export const getWeeklyRecap = async (requestedWeek, playersInfo) => {
  const season = await getSeasonWeeks().catch((err) => {
    console.error(err);
  });
  if (!season || season.completedWeeks < 1) return null;

  const txWeeks = [];
  for (let w = 1; w <= Math.min(season.regLen, season.completedWeeks + 1); w++) txWeeks.push(w);
  const txByWeek = await waitForAll(...txWeeks.map(fetchTransactions)).catch((err) => {
    console.error(err);
    return [];
  });

  return buildWeeklyRecap(season, playersInfo || {}, txByWeek, requestedWeek);
};
