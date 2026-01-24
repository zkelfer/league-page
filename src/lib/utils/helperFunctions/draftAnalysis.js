import { mapSleeperToFantasyCalc, getPickValue, getPickTier } from './playerValues';

/**
 * Calculate a letter grade based on Value Over Expectation (VOE)
 * @param {number} voe - Value over expectation
 * @returns {string} - Grade (A+, A, B, C, D, F)
 */
export const calculatePickGrade = (voe) => {
	if (voe >= 2000) return 'A+';
	if (voe >= 1000) return 'A';
	if (voe >= 500) return 'B';
	if (voe >= -500) return 'C';
	if (voe >= -1500) return 'D';
	return 'F';
};

/**
 * Calculate overall draft grade based on average VOE and total value
 * @param {number} avgVOE - Average VOE across all picks
 * @param {number} totalValue - Total roster value from draft
 * @returns {string} - Grade (A+, A, B, C, D, F)
 */
const calculateDraftGrade = (avgVOE, totalValue) => {
	// Weight: 70% VOE-based, 30% total value influence
	// High total value can boost grade, low total value can lower it
	const valueBonus = totalValue > 20000 ? 500 : totalValue > 15000 ? 250 : totalValue > 10000 ? 0 : -250;
	const adjustedVOE = avgVOE + valueBonus;

	if (adjustedVOE >= 1500) return 'A+';
	if (adjustedVOE >= 800) return 'A';
	if (adjustedVOE >= 300) return 'B';
	if (adjustedVOE >= -300) return 'C';
	if (adjustedVOE >= -800) return 'D';
	return 'F';
};

/**
 * Get expected value for a draft pick based on round and position
 * @param {number} round - Draft round (1-indexed)
 * @param {number} pickInRound - Position within round (1-indexed)
 * @param {number} leagueSize - Number of teams in league
 * @param {string} draftType - 'snake' or 'auction'
 * @param {number} auctionAmount - Bid amount for auction drafts
 * @returns {number} - Expected pick value
 */
const getExpectedValue = (round, pickInRound, leagueSize, draftType, auctionAmount = null) => {
	if (draftType === 'auction' && auctionAmount !== null) {
		// For auction drafts, scale expected value based on bid amount
		// Higher bids should yield higher expected value
		// Base assumption: $100 total budget, so bid % maps to value expectations
		const bidPercentage = auctionAmount / 100;
		// Top bid (~$40+) should expect ~7000 value, lowest bids (~$1) expect ~100 value
		return Math.round(bidPercentage * 17500);
	}

	// For snake drafts, use pick tier and round
	const tier = getPickTier(pickInRound, leagueSize);
	return getPickValue(round, new Date().getFullYear(), false, tier);
};

/**
 * Analyze a single draft and grade each pick
 * @param {Object} draft - Draft data from getPreviousDrafts
 * @param {Object} playerValues - FantasyCalc values lookup
 * @param {Object} playersInfo - Sleeper players data
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @returns {Object} - Analyzed draft with graded picks and team summaries
 */
export const analyzeDraft = (draft, playerValues, playersInfo, leagueTeamManagers) => {
	const { draftOrder, draft: draftBoard, year, draftType, reversalRound } = draft;
	const leagueSize = draftOrder.length;

	// Initialize team data
	const teamData = {};
	for (const rosterId of draftOrder) {
		teamData[rosterId] = {
			rosterId,
			picks: [],
			totalValue: 0,
			totalExpected: 0,
			totalVOE: 0,
			bestPick: null,
			worstPick: null
		};
	}

	// Analyze each pick
	const gradedPicks = [];

	for (let roundIndex = 0; roundIndex < draftBoard.length; roundIndex++) {
		const round = roundIndex + 1;
		const roundPicks = [];

		for (let colIndex = 0; colIndex < draftBoard[roundIndex].length; colIndex++) {
			const draftCell = draftBoard[roundIndex][colIndex];
			if (!draftCell || !draftCell.player) {
				roundPicks.push(null);
				continue;
			}

			// Determine pick position within round (accounting for snake draft reversal)
			let pickInRound;
			if (draftType === 'snake') {
				if (!reversalRound) {
					// Standard snake: odd rounds go forward, even rounds reverse
					pickInRound = round % 2 === 1 ? colIndex + 1 : leagueSize - colIndex;
				} else {
					// Custom reversal round
					if ((round < reversalRound && round % 2 === 0) || (round >= reversalRound && round % 2 === 1)) {
						pickInRound = leagueSize - colIndex;
					} else {
						pickInRound = colIndex + 1;
					}
				}
			} else {
				// Auction or linear draft
				pickInRound = colIndex + 1;
			}

			const playerId = draftCell.player;
			const playerInfo = playersInfo[playerId];
			const playerData = mapSleeperToFantasyCalc(playerId, playersInfo, playerValues);

			const actualValue = playerData?.value || 0;
			const expectedValue = getExpectedValue(round, pickInRound, leagueSize, draftType, draftCell.amount);
			const voe = actualValue - expectedValue;
			const grade = actualValue === 0 ? 'N/A' : calculatePickGrade(voe);

			// Determine which team made this pick
			const rosterId = draftOrder[colIndex];

			const pickData = {
				round,
				pickInRound,
				overallPick: (round - 1) * leagueSize + pickInRound,
				playerId,
				playerName: playerInfo ? `${playerInfo.fn} ${playerInfo.ln}` : 'Unknown',
				position: playerInfo?.pos || 'N/A',
				team: playerInfo?.t || 'FA',
				actualValue,
				expectedValue,
				voe,
				grade,
				auctionAmount: draftCell.amount || null,
				rosterId
			};

			roundPicks.push(pickData);

			// Update team data
			if (teamData[rosterId]) {
				teamData[rosterId].picks.push(pickData);
				teamData[rosterId].totalValue += actualValue;
				teamData[rosterId].totalExpected += expectedValue;
				teamData[rosterId].totalVOE += voe;

				// Track best/worst picks (excluding N/A grades)
				if (grade !== 'N/A') {
					if (!teamData[rosterId].bestPick || voe > teamData[rosterId].bestPick.voe) {
						teamData[rosterId].bestPick = pickData;
					}
					if (!teamData[rosterId].worstPick || voe < teamData[rosterId].worstPick.voe) {
						teamData[rosterId].worstPick = pickData;
					}
				}
			}
		}

		gradedPicks.push(roundPicks);
	}

	// Calculate team grades
	for (const rosterId of Object.keys(teamData)) {
		const team = teamData[rosterId];
		const validPicks = team.picks.filter(p => p.grade !== 'N/A');
		team.avgVOE = validPicks.length > 0 ? team.totalVOE / validPicks.length : 0;
		team.grade = calculateDraftGrade(team.avgVOE, team.totalValue);
		team.pickCount = team.picks.length;
	}

	return {
		year,
		draftType,
		draftOrder,
		reversalRound,
		gradedPicks,
		teamData
	};
};

/**
 * Analyze all drafts and compute aggregate statistics
 * @param {Array} drafts - Array of draft data from getPreviousDrafts
 * @param {Object} playerValues - FantasyCalc values lookup
 * @param {Object} playersInfo - Sleeper players data
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @returns {Object} - All analyzed drafts and aggregate manager stats
 */
export const analyzeAllDrafts = (drafts, playerValues, playersInfo, leagueTeamManagers) => {
	const analyzedDrafts = [];
	const managerStats = {};

	for (const draft of drafts) {
		const analyzed = analyzeDraft(draft, playerValues, playersInfo, leagueTeamManagers);
		analyzedDrafts.push(analyzed);

		// Aggregate manager stats
		for (const rosterId of Object.keys(analyzed.teamData)) {
			const teamData = analyzed.teamData[rosterId];

			if (!managerStats[rosterId]) {
				managerStats[rosterId] = {
					rosterId,
					drafts: 0,
					totalPicks: 0,
					totalValue: 0,
					totalVOE: 0,
					grades: [],
					bestPick: null,
					worstPick: null,
					draftYears: []
				};
			}

			managerStats[rosterId].drafts++;
			managerStats[rosterId].totalPicks += teamData.pickCount;
			managerStats[rosterId].totalValue += teamData.totalValue;
			managerStats[rosterId].totalVOE += teamData.totalVOE;
			managerStats[rosterId].grades.push(teamData.grade);
			managerStats[rosterId].draftYears.push(analyzed.year);

			// Track all-time best pick
			if (teamData.bestPick) {
				if (!managerStats[rosterId].bestPick || teamData.bestPick.voe > managerStats[rosterId].bestPick.voe) {
					managerStats[rosterId].bestPick = { ...teamData.bestPick, draftYear: analyzed.year };
				}
			}

			// Track all-time worst pick
			if (teamData.worstPick) {
				if (!managerStats[rosterId].worstPick || teamData.worstPick.voe < managerStats[rosterId].worstPick.voe) {
					managerStats[rosterId].worstPick = { ...teamData.worstPick, draftYear: analyzed.year };
				}
			}
		}
	}

	// Calculate final averages and rankings for managers
	for (const rosterId of Object.keys(managerStats)) {
		const stats = managerStats[rosterId];
		stats.avgVOE = stats.totalPicks > 0 ? stats.totalVOE / stats.totalPicks : 0;
		stats.avgGrade = calculateAverageGrade(stats.grades);
	}

	return {
		analyzedDrafts,
		managerStats
	};
};

/**
 * Calculate an average letter grade from an array of grades
 * @param {Array} grades - Array of letter grades
 * @returns {string} - Average grade
 */
const calculateAverageGrade = (grades) => {
	const gradeValues = {
		'A+': 4.3,
		'A': 4.0,
		'B': 3.0,
		'C': 2.0,
		'D': 1.0,
		'F': 0
	};

	const validGrades = grades.filter(g => g !== 'N/A');
	if (validGrades.length === 0) return 'N/A';

	const sum = validGrades.reduce((acc, g) => acc + (gradeValues[g] || 2.0), 0);
	const avg = sum / validGrades.length;

	if (avg >= 4.15) return 'A+';
	if (avg >= 3.5) return 'A';
	if (avg >= 2.5) return 'B';
	if (avg >= 1.5) return 'C';
	if (avg >= 0.5) return 'D';
	return 'F';
};

/**
 * Get draft statistics for a specific manager
 * @param {Object} analyzedDrafts - Result from analyzeAllDrafts
 * @param {number|string} rosterId - Manager's roster ID
 * @returns {Object} - Manager's draft statistics
 */
export const getManagerDraftStats = (analyzedDrafts, rosterId) => {
	const { managerStats } = analyzedDrafts;
	return managerStats[rosterId] || null;
};

/**
 * Get the color for a grade
 * @param {string} grade - Letter grade
 * @returns {string} - CSS color value
 */
export const getGradeColor = (grade) => {
	const colors = {
		'A+': '#00ceb8',
		'A': '#00ceb8',
		'B': '#58a7ff',
		'C': '#999',
		'D': '#ffae58',
		'F': '#ff5a5a',
		'N/A': '#ccc'
	};
	return colors[grade] || '#999';
};

/**
 * Format a value for display
 * @param {number} value - Dynasty value
 * @returns {string} - Formatted value string
 */
export const formatValue = (value) => {
	if (value >= 1000) {
		return `${(value / 1000).toFixed(1)}k`;
	}
	return value.toString();
};
