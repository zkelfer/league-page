import { getAllSeasonWeeks } from "./seasonWeeks";
import { getLeagueTeamManagers } from "./leagueTeamManagers";
import { waitForAll } from "./multiPromise";
import { computeAllPlay } from "#lib/utils/stats/core.js";

export { computeAllPlay };

/**
 * Luck index for the current season plus every manager-season in league
 * history (for the luckiest / unluckiest ever lists). See computeAllPlay in
 * stats/core.js for the math.
 */
export const getLuckIndex = async () => {
  const [seasons, teamManagers] = await waitForAll(
    getAllSeasonWeeks(),
    getLeagueTeamManagers(),
  ).catch((err) => {
    console.error(err);
    return [];
  });
  if (!seasons?.length || !teamManagers) {
    return { current: null, history: [], teamManagers };
  }

  const perSeason = seasons
    .filter((s) => s.completedWeeks > 0)
    .map((s) => ({ year: s.year, completedWeeks: s.completedWeeks, rows: computeAllPlay(s) }));

  const current = perSeason.find((s) => s.year === seasons[0].year) || null;

  const history = perSeason.flatMap((s) =>
    s.rows.map((r) => ({ ...r, year: s.year, completedWeeks: s.completedWeeks })),
  );

  return { current, history, teamManagers };
};
