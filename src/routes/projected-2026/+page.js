import projection from "#lib/data/projected-2026.json";

// This page is a deliberately FAKE, for-fun projection of the 2026 season.
// It reads a committed static JSON snapshot — no live Sleeper/FantasyCalc fetch.
export const prerender = false;

export function load() {
  return { projection };
}
