# CLAUDE.md — league-page context graph

A persistent map of this codebase so a fresh session can act without re-reading everything. Keep it updated when architecture changes.

## What this is
A **SvelteKit** (Svelte 5) fantasy-football league site for the dynasty league *"East vs. West Coast Dynasty Time"*. It's a customized fork of the open-source `league-page` template. Data comes from three external sources — no database:
- **Sleeper API** (`https://api.sleeper.app/v1/`) — league, rosters, matchups, drafts, transactions, standings. Read-only, no auth.
- **FantasyCalc** — current dynasty player values (used for draft grading, trade review, power rankings).
- **Contentful** — blog posts + comments (only surface with user-generated writes). Tokens are **server-only** env vars (`CONTENTFUL_SPACE`, `CONTENTFUL_ACCESS_TOKEN`, `CONTENTFUL_CLIENT_ACCESS_TOKEN`) — never expose to the client / never re-add `VITE_` prefixes.

UI: SMUI (Svelte Material UI) + SCSS themes (light + `src/theme/dark`). Deploy: Vercel adapter (Node adapter when `DOCKER_BUILD=true`).

## Data flow
1. A route's `+page.js` `load()` calls getters imported from `$lib/utils/helper.js`.
2. `helper.js` is a **barrel** re-exporting everything from `src/lib/utils/helperFunctions/*`.
3. Each helper fetches Sleeper (or FantasyCalc/Contentful) and **caches the result in a Svelte store** (`src/lib/stores.js`) so repeat calls in a session are free.
4. Components under `src/lib/<Feature>/` render the loaded data.

### Season history & rolling the year forward ⚠️
Each season is a **separate Sleeper league**, linked by `previous_league_id`. Helpers start from the configured `leagueID` and **walk the chain BACKWARD** (`league → previous_league_id → … → null`). They cannot see a *newer* league than the one configured.

**To roll the site to a new season, update ONE line:** `leagueID` in `src/lib/utils/leagueInfo.js`. Set it to the newest season's Sleeper league ID (find it via `GET /v1/user/{any_owner_id}/leagues/nfl/{year}`). Everything else (drafts, standings, records, analytics) follows the chain automatically. `excludeYearsFromStats = [2021]` skips the startup snake draft from aggregate draft stats.

## Key files
- `src/lib/utils/leagueInfo.js` — **config**: `leagueID`, `leagueName`, `dynasty`, `dues`, `enableBlog`, `homepageText`, `managers` (per-manager bios/photos/rivals).
- `src/lib/utils/tabs.js` — nav structure (top tabs + "League Info" dropdown `children`).
- `src/lib/stores.js` — writable caches, one per data domain.
- `src/lib/utils/helper.js` — export barrel; import getters from here in routes.
- `src/lib/utils/helperFunctions/`:
  - `leagueData.js` — core league object · `leagueRosters.js` — rosters (`{rosters: {byId}, startersAndReserve}`)
  - `leagueTeamManagers.js` — roster_id↔manager mapping per year · `leagueMatchups.js` / `leagueBrackets.js` — matchups & playoffs
  - `leagueStandings.js` · `leagueRecords.js` (+ `../Classes/records.js`) · `leagueAwards.js` · `leagueTransactions.js`
  - `leagueDrafts.js` — `getUpcomingDraft` (projects next year when current draft is `complete`) / `getPreviousDrafts`
  - `draftAnalysis.js` — position-weighted draft grading · `tradeAnalysis.js` — trade hindsight grading
  - `playerValues.js` — FantasyCalc fetch + `mapSleeperToFantasyCalc(pid, playersInfo, values)` + `normalizeName` + pick-value tables
  - `players.js` — Sleeper player dictionary · `nflState.js` — current season/week · `rivalryMatchups.js` — single-pair H2H
  - `universalFunctions.js` — `generateGraph`, `cleanName`, `getRosterIDFromManagerIDAndYear`, `gotoManager`, avatars, dates
  - `multiPromise.js` — `waitForAll` (Promise.all wrapper) · `news.js` · `getBlogPosts.js`

## Adding a new page (established pattern)
1. `src/routes/<name>/+page.js` — `load({fetch})` returns getter promises (see `routes/drafts/+page.js`).
2. `src/routes/<name>/+page.svelte` — thin wrapper importing the feature component.
3. `src/lib/<Feature>/index.svelte` — the UI.
4. New getter in `helperFunctions/<name>.js`; cache via a new store in `stores.js`.
5. Re-export the getter from `helper.js`.
6. Add a tab entry in `tabs.js` (Material icon + label + `dest`).

## Commands
- `npm run dev` — local dev · `npm run build` — prod build · `npm run lint` — prettier check + eslint · `npm run format` — prettier write.

## Gotchas
- **Errors are swallowed**: helpers use `.catch((err) => console.error(err))`, so on a failed fetch `res`/`data` can be `undefined` and code reading `.rosters`/`.json()` may throw at render. Guard new code; fail soft (return empty shape).
- **playerValues cache**: 24h localStorage cache; `JSON.parse` of cached values should be guarded (treat parse failure as a miss).
- **Player matching**: join Sleeper↔FantasyCalc by Sleeper ID first, then `normalizeName`.
- **XSS**: blog comments render as **plain text only** and tags are stripped server-side in `api/addBlogComments`. Never reintroduce `{@html}` on user content.
- **Two "power rankings"**: `src/lib/PowerRankings/` is the homepage *weekly-scoring* graph — distinct from the dynasty-value Power Rankings page.
