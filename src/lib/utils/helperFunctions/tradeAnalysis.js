import { mapSleeperToFantasyCalc, getPickValue, getPickTier } from './playerValues';

/**
 * Analyze a trade and determine winner/grade
 * @param {Object} trade - Trade transaction from Sleeper
 * @param {Object} playerValues - FantasyCalc values lookup
 * @param {Object} playersInfo - Sleeper players data
 * @param {Array} drafts - Previous drafts data
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @returns {Object} - Analyzed trade with sides, winner, and grade
 */
export const analyzeTrade = (trade, playerValues, playersInfo, drafts, leagueTeamManagers) => {
	const sides = [];
	const rosters = trade.rosters;

	// Initialize sides for each roster
	for (let i = 0; i < rosters.length; i++) {
		sides.push({
			rosterId: rosters[i],
			assets: [],
			totalValue: 0
		});
	}

	// Process each move in the trade
	for (const move of trade.moves) {
		for (let i = 0; i < move.length; i++) {
			const cell = move[i];

			if (!cell || cell === 'origin') continue;

			// Find the sender (origin)
			let senderIndex = move.findIndex(m => m === 'origin');

			if (cell.player) {
				// Player asset
				const playerData = mapSleeperToFantasyCalc(cell.player, playersInfo, playerValues);
				const playerInfo = playersInfo[cell.player];
				const value = playerData?.value || 0;

				sides[i].assets.push({
					type: 'player',
					playerId: cell.player,
					name: playerInfo ? `${playerInfo.fn} ${playerInfo.ln}` : 'Unknown Player',
					position: playerInfo?.pos || 'N/A',
					team: playerInfo?.t || 'FA',
					value,
					fromRoster: rosters[senderIndex]
				});
				sides[i].totalValue += value;
			} else if (cell.pick) {
				// Draft pick asset
				const pickInfo = cell.pick;
				const currentYear = new Date().getFullYear();
				const isFuture = pickInfo.season > currentYear;
				const originalOwner = pickInfo.original_owner || rosters[senderIndex];

				// Try to determine pick tier (early/mid/late) from draft order
				const pickPosition = getPickPosition(pickInfo, originalOwner, drafts);
				const tier = pickPosition ? getPickTier(pickPosition.position, pickPosition.leagueSize) : null;

				// Use tiered pick value
				const value = getPickValue(pickInfo.round, pickInfo.season, isFuture, tier);

				// Try to resolve the pick to the player it became (for completed drafts)
				const resolvedPlayer = resolvePickToPlayer(pickInfo, originalOwner, drafts, playersInfo);

				// Get the current value of the resolved player (for hindsight analysis)
				let resolvedValue = null;
				if (resolvedPlayer) {
					const resolvedPlayerData = mapSleeperToFantasyCalc(resolvedPlayer.playerId, playersInfo, playerValues);
					resolvedValue = resolvedPlayerData?.value || 0;
				}

				let asset = {
					type: 'pick',
					season: pickInfo.season,
					round: pickInfo.round,
					originalOwner: originalOwner,
					fromRoster: rosters[senderIndex],
					value,              // Estimated pick value at trade time
					resolvedValue,      // Actual player value (null if draft not complete)
					isFuture,
					tier,
					pickPosition: pickPosition?.position,
					resolvedPlayer      // Will be null if draft not yet complete
				};

				sides[i].assets.push(asset);
				sides[i].totalValue += value;
			} else if (cell.budget) {
				// FAAB budget
				sides[i].assets.push({
					type: 'budget',
					amount: cell.budget.amount,
					value: 0, // FAAB doesn't contribute to trade value
					fromRoster: rosters[senderIndex]
				});
			}
		}
	}

	// Determine winner
	const { winner, loser, differential, grade } = determineWinner(sides);

	return {
		id: trade.id,
		date: trade.date,
		season: trade.season,
		sides,
		winner,
		loser,
		differential,
		grade
	};
};

/**
 * Resolve a traded pick to the player it became (for completed drafts)
 *
 * @param {Object} pick - Pick info {season, round}
 * @param {number|string} originalOwner - The roster ID of the team whose pick it originally was
 * @param {Array} drafts - Previous drafts data (from getPreviousDrafts)
 * @param {Object} playersInfo - Sleeper players data
 * @returns {Object|null} - {playerId, name, position, team} or null if draft not complete
 */
export const resolvePickToPlayer = (pick, originalOwner, drafts, playersInfo) => {
	if (!drafts || drafts.length === 0 || !originalOwner || !playersInfo) return null;

	// Find the completed draft for this season (handle string/number type mismatch)
	const pickSeason = parseInt(pick.season);
	const draft = drafts.find(d => parseInt(d.year) === pickSeason);
	if (!draft || !draft.draft || !draft.draftOrder) return null;

	const draftOrder = draft.draftOrder;

	// Normalize originalOwner for comparison
	const ownerNum = parseInt(originalOwner);
	const ownerStr = String(originalOwner);

	// Find the owner's slot position in the draft order
	let slotIndex = -1;
	for (let i = 0; i < draftOrder.length; i++) {
		const slotOwner = draftOrder[i];
		if (slotOwner === originalOwner || slotOwner === ownerNum || slotOwner === ownerStr ||
			parseInt(slotOwner) === ownerNum || String(slotOwner) === ownerStr) {
			slotIndex = i;
			break;
		}
	}

	if (slotIndex < 0) return null;

	// Get the pick from the draft board
	const roundIndex = pick.round - 1;
	if (roundIndex < 0 || roundIndex >= draft.draft.length) return null;

	const draftCell = draft.draft[roundIndex][slotIndex];
	if (!draftCell || !draftCell.player) return null;

	// Get player info
	const playerId = draftCell.player;
	const playerInfo = playersInfo[playerId];

	if (!playerInfo) {
		return {
			playerId,
			name: 'Unknown Player',
			position: 'N/A',
			team: 'FA'
		};
	}

	return {
		playerId,
		name: `${playerInfo.fn} ${playerInfo.ln}`,
		position: playerInfo.pos || 'N/A',
		team: playerInfo.t || 'FA'
	};
};

/**
 * Get the draft position for a pick based on the original owner
 * Uses the draft order to determine where in the round the pick falls
 *
 * @param {Object} pick - Pick info {season, round}
 * @param {number|string} originalOwner - The roster ID of the team whose pick it originally was
 * @param {Array} drafts - Previous drafts data
 * @returns {Object|null} - {position, leagueSize} or null if not found
 */
export const getPickPosition = (pick, originalOwner, drafts) => {
	if (!drafts || drafts.length === 0 || !originalOwner) return null;

	// Find the draft for this season (handle string/number type mismatch)
	const pickSeason = parseInt(pick.season);
	const draft = drafts.find(d => parseInt(d.year) === pickSeason);
	if (!draft || !draft.draftOrder) return null;

	const draftOrder = draft.draftOrder;
	const leagueSize = draftOrder.length;

	// Normalize originalOwner for comparison
	const ownerNum = parseInt(originalOwner);
	const ownerStr = String(originalOwner);

	// Find the owner's position in the draft order
	let position = -1;
	for (let i = 0; i < draftOrder.length; i++) {
		const slotOwner = draftOrder[i];
		if (slotOwner === originalOwner || slotOwner === ownerNum || slotOwner === ownerStr ||
			parseInt(slotOwner) === ownerNum || String(slotOwner) === ownerStr) {
			position = i + 1; // Convert to 1-indexed
			break;
		}
	}

	if (position < 0) return null;

	return { position, leagueSize };
};

/**
 * Determine the winner of a trade
 * @param {Array} sides - Trade sides with values
 * @returns {Object} - Winner info, loser info, differential, and grade
 */
const determineWinner = (sides) => {
	if (sides.length !== 2) {
		// Multi-team trade - more complex evaluation
		const sorted = [...sides].sort((a, b) => b.totalValue - a.totalValue);
		return {
			winner: sorted[0].rosterId,
			loser: sorted[sorted.length - 1].rosterId,
			differential: sorted[0].totalValue - sorted[sorted.length - 1].totalValue,
			grade: calculateGrade(sorted[0].totalValue, sorted[sorted.length - 1].totalValue)
		};
	}

	const [side1, side2] = sides;
	const diff = side1.totalValue - side2.totalValue;

	if (Math.abs(diff) < 500) {
		// Very close trade - call it a draw
		return {
			winner: null,
			loser: null,
			differential: Math.abs(diff),
			grade: 'C'
		};
	}

	if (diff > 0) {
		return {
			winner: side1.rosterId,
			loser: side2.rosterId,
			differential: diff,
			grade: calculateGrade(side1.totalValue, side2.totalValue)
		};
	} else {
		return {
			winner: side2.rosterId,
			loser: side1.rosterId,
			differential: Math.abs(diff),
			grade: calculateGrade(side2.totalValue, side1.totalValue)
		};
	}
};

/**
 * Calculate trade grade based on value differential
 * @param {number} winnerValue - Total value received by winner
 * @param {number} loserValue - Total value received by loser
 * @returns {string} - Grade (A+, A, B, C, D, F)
 */
const calculateGrade = (winnerValue, loserValue) => {
	if (winnerValue === 0 && loserValue === 0) return 'C';
	if (loserValue === 0) return 'A+';

	const advantage = (winnerValue - loserValue) / loserValue;

	if (advantage >= 0.4) return 'A+';
	if (advantage >= 0.25) return 'A';
	if (advantage >= 0.15) return 'B';
	if (advantage >= 0.05) return 'C';
	if (advantage >= -0.05) return 'C';
	return 'C'; // Should not reach here for winner
};

/**
 * Get grade for the losing side
 * @param {string} winnerGrade - The winner's grade
 * @returns {string} - Loser's grade
 */
export const getLoserGrade = (winnerGrade) => {
	const gradeMap = {
		'A+': 'F',
		'A': 'D',
		'B': 'C',
		'C': 'C'
	};
	return gradeMap[winnerGrade] || 'C';
};

/**
 * Get aggregate stats for a manager across all trades
 * @param {Array} analyzedTrades - Array of analyzed trade objects
 * @param {number} rosterId - Manager's roster ID
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @returns {Object} - Manager's trade statistics
 */
export const getManagerStats = (analyzedTrades, rosterId, leagueTeamManagers) => {
	let wins = 0;
	let losses = 0;
	let draws = 0;
	let netValue = 0;
	let bestTrade = null;
	let worstTrade = null;
	let bestTradeValue = -Infinity;
	let worstTradeValue = Infinity;

	for (const trade of analyzedTrades) {
		// Check if this roster was involved in the trade
		const side = trade.sides.find(s => s.rosterId === rosterId);
		if (!side) continue;

		// Find what the other side(s) received
		const otherSides = trade.sides.filter(s => s.rosterId !== rosterId);
		const otherValue = otherSides.reduce((sum, s) => sum + s.totalValue, 0) / otherSides.length;

		const valueGained = side.totalValue - otherValue;
		netValue += valueGained;

		if (trade.winner === rosterId) {
			wins++;
		} else if (trade.loser === rosterId) {
			losses++;
		} else {
			draws++;
		}

		// Track best and worst trades
		if (valueGained > bestTradeValue) {
			bestTradeValue = valueGained;
			bestTrade = trade;
		}
		if (valueGained < worstTradeValue) {
			worstTradeValue = valueGained;
			worstTrade = trade;
		}
	}

	return {
		rosterId,
		wins,
		losses,
		draws,
		netValue: Math.round(netValue),
		bestTrade,
		worstTrade,
		totalTrades: wins + losses + draws
	};
};

/**
 * Recalculate a trade using hindsight values (actual player values for resolved picks)
 * @param {Object} trade - Analyzed trade object
 * @returns {Object} - Trade with hindsight analysis added
 */
export const analyzeTradeWithHindsight = (trade) => {
	// Create hindsight sides with recalculated values
	const hindsightSides = trade.sides.map(side => {
		let hindsightTotal = 0;

		const hindsightAssets = side.assets.map(asset => {
			if (asset.type === 'pick' && asset.resolvedValue !== null) {
				// Use the actual player value instead of estimated pick value
				hindsightTotal += asset.resolvedValue;
				return {
					...asset,
					hindsightValue: asset.resolvedValue,
					valueDiff: asset.resolvedValue - asset.value // Positive = pick was worth more than estimated
				};
			} else {
				// For players and unresolved picks, use original value
				hindsightTotal += asset.value;
				return {
					...asset,
					hindsightValue: asset.value,
					valueDiff: 0
				};
			}
		});

		return {
			...side,
			assets: hindsightAssets,
			hindsightTotal
		};
	});

	// Determine hindsight winner
	const hindsightResult = determineWinnerFromTotals(hindsightSides.map(s => ({
		rosterId: s.rosterId,
		totalValue: s.hindsightTotal
	})));

	return {
		...trade,
		sides: hindsightSides,
		hindsight: {
			winner: hindsightResult.winner,
			loser: hindsightResult.loser,
			differential: hindsightResult.differential,
			grade: hindsightResult.grade
		}
	};
};

/**
 * Helper function to determine winner from side totals
 * @param {Array} sides - Array of {rosterId, totalValue}
 * @returns {Object} - Winner determination result
 */
const determineWinnerFromTotals = (sides) => {
	if (sides.length !== 2) {
		const sorted = [...sides].sort((a, b) => b.totalValue - a.totalValue);
		return {
			winner: sorted[0].rosterId,
			loser: sorted[sorted.length - 1].rosterId,
			differential: sorted[0].totalValue - sorted[sorted.length - 1].totalValue,
			grade: calculateGrade(sorted[0].totalValue, sorted[sorted.length - 1].totalValue)
		};
	}

	const [side1, side2] = sides;
	const diff = side1.totalValue - side2.totalValue;

	if (Math.abs(diff) < 500) {
		return {
			winner: null,
			loser: null,
			differential: Math.abs(diff),
			grade: 'C'
		};
	}

	if (diff > 0) {
		return {
			winner: side1.rosterId,
			loser: side2.rosterId,
			differential: diff,
			grade: calculateGrade(side1.totalValue, side2.totalValue)
		};
	} else {
		return {
			winner: side2.rosterId,
			loser: side1.rosterId,
			differential: Math.abs(diff),
			grade: calculateGrade(side2.totalValue, side1.totalValue)
		};
	}
};

/**
 * Analyze all trades and get manager rankings
 * @param {Array} trades - Raw trade transactions
 * @param {Object} playerValues - FantasyCalc values lookup
 * @param {Object} playersInfo - Sleeper players data
 * @param {Array} drafts - Previous drafts data
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @returns {Object} - Analyzed trades and manager stats
 */
export const analyzeAllTrades = (trades, playerValues, playersInfo, drafts, leagueTeamManagers) => {
	// Filter to only trades
	const tradeTransactions = trades.filter(t => t.type === 'trade');

	// Analyze each trade
	const analyzedTrades = tradeTransactions.map(trade =>
		analyzeTrade(trade, playerValues, playersInfo, drafts, leagueTeamManagers)
	);

	// Get unique roster IDs from all trades
	const rosterIds = new Set();
	for (const trade of analyzedTrades) {
		for (const side of trade.sides) {
			rosterIds.add(side.rosterId);
		}
	}

	// Calculate stats for each manager
	const managerStats = {};
	for (const rosterId of rosterIds) {
		managerStats[rosterId] = getManagerStats(analyzedTrades, rosterId, leagueTeamManagers);
	}

	return {
		analyzedTrades,
		managerStats
	};
};
