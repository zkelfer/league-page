import { loadPlayers, getPlayerValues } from "$lib/utils/helper";

export async function load({ fetch }) {
  const playersData = loadPlayers(fetch);
  const playerValuesData = getPlayerValues(fetch);

  return {
    playersData,
    playerValuesData,
  };
}
