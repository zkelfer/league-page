import { getHeadToHead } from "$lib/utils/helper";

export async function load() {
  return {
    headToHeadData: getHeadToHead(),
  };
}
