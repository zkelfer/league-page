import { get } from 'svelte/store';
import { playerValuesStore } from '$lib/stores';
import { browser } from '$app/environment';

const CACHE_KEY = 'playerValues';
const CACHE_EXPIRY_KEY = 'playerValuesExpiry';
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Fetch current dynasty player values from FantasyCalc API
 * @param {Function} fetchFn - Optional fetch function (for SSR compatibility)
 * @returns {Promise<{values: Object, stale: boolean}>}
 */
export const getPlayerValues = async (fetchFn = fetch) => {
	const storeVal = get(playerValuesStore);

	if (storeVal && Object.keys(storeVal).length > 0) {
		return { values: storeVal, stale: false };
	}

	// Check localStorage cache
	if (browser) {
		const cached = localStorage.getItem(CACHE_KEY);
		const expiry = localStorage.getItem(CACHE_EXPIRY_KEY);

		if (cached && expiry && Date.now() < parseInt(expiry)) {
			try {
				const values = JSON.parse(cached);
				if (values && Object.keys(values).length > 0) {
					playerValuesStore.set(values);
					return { values, stale: true };
				}
			} catch (err) {
				// corrupted cache — treat as a miss and re-fetch below
				console.error('Corrupted playerValues cache, refetching:', err);
			}
		}
	}

	// Fetch fresh data from FantasyCalc
	try {
		const response = await fetchFn(
			'https://api.fantasycalc.com/values/current?isDynasty=true&numQbs=1&numTeams=12&ppr=0.5'
		);

		if (!response.ok) {
			throw new Error(`FantasyCalc API error: ${response.status}`);
		}

		const data = await response.json();
		const values = processFantasyCalcData(data);

		if (browser) {
			localStorage.setItem(CACHE_KEY, JSON.stringify(values));
			localStorage.setItem(CACHE_EXPIRY_KEY, (Date.now() + CACHE_DURATION).toString());
			playerValuesStore.set(values);
		}

		return { values, stale: false };
	} catch (error) {
		console.error('Failed to fetch player values:', error);
		return { values: {}, stale: false };
	}
};

/**
 * Process FantasyCalc API response into a lookup object
 * @param {Array} data - FantasyCalc API response
 * @returns {Object} - Player values indexed by normalized name
 */
const processFantasyCalcData = (data) => {
	const values = {};

	for (const player of data) {
		const normalizedName = normalizeName(player.player.name);
		values[normalizedName] = {
			value: player.value,
			rank: player.overallRank,
			positionRank: player.positionRank,
			trend30Day: player.trend30Day,
			name: player.player.name,
			position: player.player.position,
			team: player.player.maybeTeam,
			sleeperId: player.player.sleeperId
		};

		// Also index by Sleeper ID if available
		if (player.player.sleeperId) {
			values[`sleeper_${player.player.sleeperId}`] = values[normalizedName];
		}
	}

	return values;
};

/**
 * Normalize player name for matching
 * @param {string} name - Player name
 * @returns {string} - Normalized name
 */
const normalizeName = (name) => {
	if (!name) return '';
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '')
		.replace(/jr$|sr$|ii$|iii$|iv$|v$/g, '');
};

/**
 * Get value for a Sleeper player by ID
 * @param {string} playerId - Sleeper player ID
 * @param {Object} playersInfo - Sleeper players data
 * @param {Object} playerValues - FantasyCalc values lookup
 * @returns {Object|null} - Player value data or null
 */
export const mapSleeperToFantasyCalc = (playerId, playersInfo, playerValues) => {
	if (!playerId || !playersInfo || !playerValues) return null;

	// First try direct Sleeper ID lookup
	const byId = playerValues[`sleeper_${playerId}`];
	if (byId) return byId;

	// Fall back to name matching
	const player = playersInfo[playerId];
	if (!player) return null;

	const fullName = `${player.fn} ${player.ln}`;
	const normalizedName = normalizeName(fullName);

	return playerValues[normalizedName] || null;
};

/**
 * Pick value tiers
 * Early = picks 1-4, Mid = picks 5-8, Late = picks 9-12
 */
const PICK_VALUES = {
	1: { early: 7000, mid: 4000, late: 3000 },
	2: { early: 2000, mid: 1500, late: 1200 },
	3: { early: 1000, mid: 800, late: 650 },
	4: { early: 500, mid: 400, late: 300 },
	5: { early: 200, mid: 150, late: 100 }
};

/**
 * Get standard dynasty value for a draft pick
 * @param {number} round - Pick round (1-5)
 * @param {number} season - Draft year
 * @param {boolean} isFuture - Whether the pick is for a future season
 * @param {string} tier - 'early', 'mid', 'late', or null for average
 * @returns {number} - Estimated pick value
 */
export const getPickValue = (round, season, isFuture = false, tier = null) => {
	const roundValues = PICK_VALUES[round] || PICK_VALUES[5];

	let baseValue;
	if (tier && roundValues[tier]) {
		baseValue = roundValues[tier];
	} else {
		// Average of early, mid, late
		baseValue = Math.round((roundValues.early + roundValues.mid + roundValues.late) / 3);
	}

	// Future picks are worth slightly less due to uncertainty
	if (isFuture) {
		const currentYear = new Date().getFullYear();
		const yearsOut = season - currentYear;
		// Reduce value by 10% per year in the future
		return Math.round(baseValue * Math.pow(0.9, yearsOut));
	}

	return baseValue;
};

/**
 * Determine pick tier (early/mid/late) based on draft position
 * @param {number} position - Draft position (1-12 in a 12-team league)
 * @param {number} leagueSize - Number of teams in the league
 * @returns {string} - 'early', 'mid', or 'late'
 */
export const getPickTier = (position, leagueSize = 12) => {
	const third = leagueSize / 3;
	if (position <= third) return 'early';
	if (position <= third * 2) return 'mid';
	return 'late';
};

/**
 * Get position-specific pick value adjustments
 * @param {number} round - Pick round
 * @param {number} pickInRound - Pick position within round (1-12)
 * @returns {number} - Adjusted pick value
 */
export const getDetailedPickValue = (round, pickInRound = 6) => {
	const tier = getPickTier(pickInRound, 12);
	return getPickValue(round, new Date().getFullYear(), false, tier);
};
