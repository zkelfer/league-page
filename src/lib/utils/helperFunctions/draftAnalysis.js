import { mapSleeperToFantasyCalc } from './playerValues';

/**
 * Override draft types for specific years
 * 2021 was snake, all other years are linear
 */
const getDraftType = (year, originalType) => {
	const yearNum = parseInt(year);
	if (yearNum === 2021) return 'snake';
	return 'linear';
};

/**
 * Calculate expected value share for a pick position using flattened curve
 * 1.01 expected to get ~14% of round value, 1.10 gets ~6%
 * @param {number} pickInRound - Position within round (1-indexed)
 * @param {number} leagueSize - Number of teams
 * @returns {number} - Expected share of round value (0-1)
 */
const getExpectedShare = (pickInRound, leagueSize) => {
	// Flattened curve: weight = 1 + (N - pickInRound) * 0.148
	// This gives ~14% for pick 1 and ~6% for pick 10 in a 10-team league
	const factor = 0.148;
	const pickWeight = 1 + (leagueSize - pickInRound) * factor;
	const totalWeight = leagueSize + (leagueSize * (leagueSize - 1) / 2) * factor;
	return pickWeight / totalWeight;
};

/**
 * Calculate a letter grade based on actual value vs expected value for pick position
 * Uses minimum value thresholds for top grades to ensure A/A+ = truly elite players
 * @param {number} actualValue - Player's current value
 * @param {number} expectedValue - Expected value based on pick position
 * @returns {string} - Grade (A+, A, B+, B, C, D, F)
 */
export const calculatePickGrade = (actualValue, expectedValue) => {
	if (expectedValue === 0 || actualValue === 0) return 'N/A';

	const percentDiff = (actualValue - expectedValue) / expectedValue;

	// A+ = ELITE player (2k+ value) who significantly outperformed expectations
	if (actualValue >= 2000 && percentDiff >= 0.5) return 'A+';

	// A = Special player (1.5k+ value) who outperformed well
	if (actualValue >= 1500 && percentDiff >= 0.25) return 'A';

	// B+ = Great value - strong outperformance regardless of absolute value
	if (percentDiff >= 0.4) return 'B+';

	// B = Solid pick - modest outperformance
	if (percentDiff >= 0.1) return 'B';

	// C = Met expectations (within reasonable range)
	if (percentDiff >= -0.2) return 'C';

	// D = Below expectations
	if (percentDiff >= -0.4) return 'D';

	// F = Significantly below expectations
	return 'F';
};

/**
 * Calculate a letter grade based on actual value vs whole draft average
 * @param {number} actualValue - Player's current value
 * @param {number} draftAverage - Average value of ALL picks in the draft
 * @returns {string} - Grade (A+, A, B+, B, C, D, F)
 */
const calculateDraftClassGrade = (actualValue, draftAverage) => {
	if (draftAverage === 0 || actualValue === 0) return 'N/A';

	const percentDiff = (actualValue - draftAverage) / draftAverage;

	if (percentDiff >= 1.5) return 'A+';    // 150%+ above draft average
	if (percentDiff >= 0.75) return 'A';    // 75-150% above
	if (percentDiff >= 0.35) return 'B+';   // 35-75% above
	if (percentDiff >= 0.1) return 'B';     // 10-35% above
	if (percentDiff >= -0.2) return 'C';    // within 20% below
	if (percentDiff >= -0.5) return 'D';    // 20-50% below
	return 'F';                              // 50%+ below
};

/**
 * Calculate overall draft grade based on total value relative to draft average
 * @param {number} teamTotalValue - Team's total draft value
 * @param {number} draftAveragePerTeam - Average total value per team in the draft
 * @returns {string} - Grade (A+, A, B+, B, C, D, F)
 */
const calculateDraftGrade = (teamTotalValue, draftAveragePerTeam) => {
	if (draftAveragePerTeam === 0) return 'C';

	const percentDiff = (teamTotalValue - draftAveragePerTeam) / draftAveragePerTeam;

	if (percentDiff >= 0.35) return 'A+';
	if (percentDiff >= 0.2) return 'A';
	if (percentDiff >= 0.1) return 'B+';
	if (percentDiff >= 0.0) return 'B';
	if (percentDiff >= -0.1) return 'C';
	if (percentDiff >= -0.2) return 'D';
	return 'F';
};

/**
 * Analyze a single draft and grade each pick based on position-weighted expectations
 * @param {Object} draft - Draft data from getPreviousDrafts
 * @param {Object} playerValues - FantasyCalc values lookup
 * @param {Object} playersInfo - Sleeper players data
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @returns {Object} - Analyzed draft with graded picks and team summaries
 */
export const analyzeDraft = (draft, playerValues, playersInfo, leagueTeamManagers) => {
	const { draftOrder, draft: draftBoard, year, draftType: originalDraftType, reversalRound } = draft;
	const leagueSize = draftOrder.length;

	// Override draft type based on year
	const draftType = getDraftType(year, originalDraftType);

	// First pass: collect all player values and calculate round totals
	const roundData = [];
	const pickDataByRound = [];
	let totalDraftValue = 0;
	let totalPickCount = 0;

	for (let roundIndex = 0; roundIndex < draftBoard.length; roundIndex++) {
		const round = roundIndex + 1;
		const roundValues = [];
		const roundPicksData = [];

		for (let colIndex = 0; colIndex < draftBoard[roundIndex].length; colIndex++) {
			const draftCell = draftBoard[roundIndex][colIndex];
			if (!draftCell || !draftCell.player) {
				roundPicksData.push(null);
				continue;
			}

			// Determine pick position within round (accounting for snake draft reversal)
			let pickInRound;
			if (draftType === 'snake') {
				if (!reversalRound) {
					pickInRound = round % 2 === 1 ? colIndex + 1 : leagueSize - colIndex;
				} else {
					if ((round < reversalRound && round % 2 === 0) || (round >= reversalRound && round % 2 === 1)) {
						pickInRound = leagueSize - colIndex;
					} else {
						pickInRound = colIndex + 1;
					}
				}
			} else {
				// Linear draft - same order every round
				pickInRound = colIndex + 1;
			}

			const playerId = draftCell.player;
			const playerInfo = playersInfo[playerId];
			const playerData = mapSleeperToFantasyCalc(playerId, playersInfo, playerValues);
			const actualValue = playerData?.value || 0;

			// Determine which team made this pick (use newOwner if pick was traded)
			const originalSlot = draftOrder[colIndex];
			const rosterId = draftCell.newOwner || originalSlot;

			roundValues.push(actualValue);
			totalDraftValue += actualValue;
			totalPickCount++;

			roundPicksData.push({
				round,
				pickInRound,
				overallPick: (round - 1) * leagueSize + pickInRound,
				playerId,
				playerName: playerInfo ? `${playerInfo.fn} ${playerInfo.ln}` : 'Unknown',
				position: playerInfo?.pos || 'N/A',
				team: playerInfo?.t || 'FA',
				actualValue,
				auctionAmount: draftCell.amount || null,
				rosterId,
				colIndex
			});
		}

		// Calculate round total (including 0 values for proper share calculation)
		const roundTotal = roundValues.reduce((sum, v) => sum + v, 0);

		roundData.push({ round, roundTotal, pickCount: roundValues.length });
		pickDataByRound.push(roundPicksData);
	}

	// Calculate whole draft average (for draft class grading)
	const draftAverage = totalPickCount > 0 ? totalDraftValue / totalPickCount : 0;

	// Initialize team data
	const teamData = {};
	for (const rosterId of draftOrder) {
		teamData[rosterId] = {
			rosterId,
			picks: [],
			totalValue: 0,
			totalExpected: 0,
			bestPick: null,
			worstPick: null
		};
	}

	// Second pass: grade picks based on position-weighted expected values
	const gradedPicks = [];

	for (let roundIndex = 0; roundIndex < pickDataByRound.length; roundIndex++) {
		const { roundTotal } = roundData[roundIndex];
		const roundPicks = [];

		for (const pickInfo of pickDataByRound[roundIndex]) {
			if (!pickInfo) {
				roundPicks.push(null);
				continue;
			}

			// Calculate expected value based on pick position
			const expectedShare = getExpectedShare(pickInfo.pickInRound, leagueSize);
			const expectedValue = roundTotal * expectedShare;
			const voe = pickInfo.actualValue - expectedValue;
			const grade = calculatePickGrade(pickInfo.actualValue, expectedValue);

			// Also calculate grade vs whole draft average
			const draftClassGrade = calculateDraftClassGrade(pickInfo.actualValue, draftAverage);
			const vsDraftAvg = pickInfo.actualValue - draftAverage;

			const pickData = {
				...pickInfo,
				expectedValue,
				expectedShare,
				voe,
				grade,
				draftClassGrade,
				vsDraftAvg,
				draftAverage
			};

			roundPicks.push(pickData);

			// Update team data (initialize if team acquired picks via trade)
			const rosterId = pickInfo.rosterId;
			if (!teamData[rosterId]) {
				teamData[rosterId] = {
					rosterId,
					picks: [],
					totalValue: 0,
					totalExpected: 0,
					bestPick: null,
					worstPick: null
				};
			}

			teamData[rosterId].picks.push(pickData);
			teamData[rosterId].totalValue += pickInfo.actualValue;
			teamData[rosterId].totalExpected += expectedValue;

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

		gradedPicks.push(roundPicks);
	}

	// Calculate draft-wide average per team
	const allTeamValues = Object.values(teamData).map(t => t.totalValue);
	const draftAveragePerTeam = allTeamValues.length > 0
		? allTeamValues.reduce((sum, v) => sum + v, 0) / allTeamValues.length
		: 0;

	// Calculate team grades based on total value relative to draft average
	for (const rosterId of Object.keys(teamData)) {
		const team = teamData[rosterId];
		team.grade = calculateDraftGrade(team.totalValue, draftAveragePerTeam);
		team.pickCount = team.picks.length;
		team.draftAveragePerTeam = draftAveragePerTeam;
	}

	return {
		year,
		draftType,
		draftOrder,
		reversalRound,
		gradedPicks,
		teamData,
		roundData,
		draftAveragePerTeam,
		draftAverage,
		totalDraftValue,
		totalPickCount
	};
};

/**
 * Analyze all drafts and compute aggregate statistics including draft facts
 * @param {Array} drafts - Array of draft data from getPreviousDrafts
 * @param {Object} playerValues - FantasyCalc values lookup
 * @param {Object} playersInfo - Sleeper players data
 * @param {Object} leagueTeamManagers - Team manager mappings
 * @param {Array} excludeYearsFromStats - Years to exclude from leaderboard stats (but still show grades)
 * @returns {Object} - All analyzed drafts, manager stats, and draft facts
 */
export const analyzeAllDrafts = (drafts, playerValues, playersInfo, leagueTeamManagers, excludeYearsFromStats = []) => {
	const analyzedDrafts = [];
	const managerStats = {};

	// Track draft facts across all drafts (excluding snake drafts for position-based stats)
	const draftFacts = {
		bestPickByPosition: {},      // Best pick at each overall position (1.01, 1.02, etc.) by VOE
		worstPickByPosition: {},     // Worst pick at each overall position
		avgValueByPosition: {},      // Average value at each position
		totalValueByPosition: {},    // Total value at each position (for best slot by total value)
		pickCountByPosition: {},     // Number of picks at each position
		allTimeBestPick: null,       // Single best VOE pick ever
		allTimeWorstPick: null,      // Single worst VOE pick ever
		biggestSteals: [],           // Late picks with high value vs draft average
		biggestBusts: [],            // Early picks with low value vs draft average
		bestFirstRoundPick: null,
		worstFirstRoundPick: null,
		draftClassRankings: []       // Rankings of draft classes by average value
	};

	for (const draft of drafts) {
		const analyzed = analyzeDraft(draft, playerValues, playersInfo, leagueTeamManagers);
		analyzedDrafts.push(analyzed);

		const isExcluded = excludeYearsFromStats.includes(analyzed.year) || excludeYearsFromStats.includes(parseInt(analyzed.year));
		const isLinear = analyzed.draftType === 'linear';

		// Track draft class info for rankings
		if (!isExcluded) {
			draftFacts.draftClassRankings.push({
				year: analyzed.year,
				draftType: analyzed.draftType,
				totalValue: analyzed.totalDraftValue,
				pickCount: analyzed.totalPickCount,
				avgValue: analyzed.draftAverage
			});
		}

		// Process all picks for draft facts (only linear drafts for position stats)
		for (const roundPicks of analyzed.gradedPicks) {
			for (const pick of roundPicks) {
				if (!pick || pick.grade === 'N/A') continue;

				const posKey = `${pick.round}.${String(pick.pickInRound).padStart(2, '0')}`;

				// Track position-based stats only for linear drafts and non-excluded years
				if (isLinear && !isExcluded) {
					// Initialize position tracking
					if (!draftFacts.avgValueByPosition[posKey]) {
						draftFacts.avgValueByPosition[posKey] = 0;
						draftFacts.totalValueByPosition[posKey] = 0;
						draftFacts.pickCountByPosition[posKey] = 0;
						draftFacts.bestPickByPosition[posKey] = null;
						draftFacts.worstPickByPosition[posKey] = null;
					}

					// Update totals
					draftFacts.avgValueByPosition[posKey] += pick.actualValue;
					draftFacts.totalValueByPosition[posKey] += pick.actualValue;
					draftFacts.pickCountByPosition[posKey]++;

					// Track best/worst at position (by VOE)
					const pickWithYear = { ...pick, draftYear: analyzed.year };
					if (!draftFacts.bestPickByPosition[posKey] || pick.voe > draftFacts.bestPickByPosition[posKey].voe) {
						draftFacts.bestPickByPosition[posKey] = pickWithYear;
					}
					if (!draftFacts.worstPickByPosition[posKey] || pick.voe < draftFacts.worstPickByPosition[posKey].voe) {
						draftFacts.worstPickByPosition[posKey] = pickWithYear;
					}

					// Track first round best/worst
					if (pick.round === 1) {
						if (!draftFacts.bestFirstRoundPick || pick.voe > draftFacts.bestFirstRoundPick.voe) {
							draftFacts.bestFirstRoundPick = pickWithYear;
						}
						if (!draftFacts.worstFirstRoundPick || pick.voe < draftFacts.worstFirstRoundPick.voe) {
							draftFacts.worstFirstRoundPick = pickWithYear;
						}
					}
				}

				// Track all-time best/worst and steals/busts (all drafts, using vsDraftAvg)
				if (!isExcluded) {
					const pickWithYear = { ...pick, draftYear: analyzed.year };

					// Best/worst by VOE
					if (!draftFacts.allTimeBestPick || pick.voe > draftFacts.allTimeBestPick.voe) {
						draftFacts.allTimeBestPick = pickWithYear;
					}
					if (!draftFacts.allTimeWorstPick || pick.voe < draftFacts.allTimeWorstPick.voe) {
						draftFacts.allTimeWorstPick = pickWithYear;
					}

					// Steals: picks in round 3+ with high value vs draft average
					if (pick.round >= 3 && pick.vsDraftAvg > 0) {
						draftFacts.biggestSteals.push(pickWithYear);
					}

					// Busts: round 1-2 picks with low value vs draft average
					if (pick.round <= 2 && pick.vsDraftAvg < 0) {
						draftFacts.biggestBusts.push(pickWithYear);
					}
				}
			}
		}

		// Skip this draft for manager aggregate stats if excluded
		if (isExcluded) continue;

		// Aggregate manager stats
		for (const rosterId of Object.keys(analyzed.teamData)) {
			const teamData = analyzed.teamData[rosterId];

			if (!managerStats[rosterId]) {
				managerStats[rosterId] = {
					rosterId,
					drafts: 0,
					totalPicks: 0,
					totalValue: 0,
					totalExpected: 0,
					grades: [],
					bestPick: null,
					worstPick: null,
					draftYears: []
				};
			}

			managerStats[rosterId].drafts++;
			managerStats[rosterId].totalPicks += teamData.pickCount;
			managerStats[rosterId].totalValue += teamData.totalValue;
			managerStats[rosterId].totalExpected += teamData.totalExpected;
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

	// Finalize averages for position stats
	for (const posKey of Object.keys(draftFacts.avgValueByPosition)) {
		const count = draftFacts.pickCountByPosition[posKey];
		if (count > 0) {
			draftFacts.avgValueByPosition[posKey] = Math.round(draftFacts.avgValueByPosition[posKey] / count);
		}
	}

	// Sort and limit steals/busts (by vsDraftAvg)
	draftFacts.biggestSteals.sort((a, b) => b.vsDraftAvg - a.vsDraftAvg);
	draftFacts.biggestSteals = draftFacts.biggestSteals.slice(0, 10);

	draftFacts.biggestBusts.sort((a, b) => a.vsDraftAvg - b.vsDraftAvg);
	draftFacts.biggestBusts = draftFacts.biggestBusts.slice(0, 10);

	// Calculate best/worst average pick positions (which slot performs best on average)
	const positionPerformance = [];
	for (const posKey of Object.keys(draftFacts.avgValueByPosition)) {
		positionPerformance.push({
			position: posKey,
			avgValue: draftFacts.avgValueByPosition[posKey],
			totalValue: draftFacts.totalValueByPosition[posKey],
			count: draftFacts.pickCountByPosition[posKey],
			bestPick: draftFacts.bestPickByPosition[posKey],
			worstPick: draftFacts.worstPickByPosition[posKey]
		});
	}

	// Best average position (excluding 1.01)
	const nonFirstOverall = positionPerformance.filter(p => p.position !== '1.01');
	nonFirstOverall.sort((a, b) => b.avgValue - a.avgValue);
	draftFacts.bestAvgPositionExcluding101 = nonFirstOverall[0] || null;

	// All positions sorted by average
	positionPerformance.sort((a, b) => b.avgValue - a.avgValue);
	draftFacts.bestAvgPosition = positionPerformance[0] || null;
	draftFacts.worstAvgPosition = positionPerformance[positionPerformance.length - 1] || null;

	// Best positions by total value
	const byTotalValue = [...positionPerformance].sort((a, b) => b.totalValue - a.totalValue);
	draftFacts.bestPositionsByTotalValue = byTotalValue.slice(0, 10);

	// Sort draft class rankings by average value (best class first)
	draftFacts.draftClassRankings.sort((a, b) => b.avgValue - a.avgValue);

	// Calculate final averages and rankings for managers
	for (const rosterId of Object.keys(managerStats)) {
		const stats = managerStats[rosterId];
		stats.avgGrade = calculateAverageGrade(stats.grades);
		stats.totalVOE = stats.totalValue - stats.totalExpected;
		stats.avgValuePerPick = stats.totalPicks > 0 ? Math.round(stats.totalValue / stats.totalPicks) : 0;
	}

	return {
		analyzedDrafts,
		managerStats,
		draftFacts
	};
};

/**
 * Calculate an average letter grade from an array of grades
 * @param {Array} grades - Array of letter grades
 * @returns {string} - Average grade
 */
const calculateAverageGrade = (grades) => {
	const gradeValues = {
		'A+': 4.5,
		'A': 4.0,
		'B+': 3.5,
		'B': 3.0,
		'C': 2.0,
		'D': 1.0,
		'F': 0
	};

	const validGrades = grades.filter(g => g !== 'N/A');
	if (validGrades.length === 0) return 'N/A';

	const sum = validGrades.reduce((acc, g) => acc + (gradeValues[g] || 2.0), 0);
	const avg = sum / validGrades.length;

	if (avg >= 4.25) return 'A+';
	if (avg >= 3.75) return 'A';
	if (avg >= 3.25) return 'B+';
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
	// Blitz-aligned grade colors — medium-dark so white badge text stays legible.
	const colors = {
		'A+': '#00b07a',
		'A': '#00b8a3',
		'B+': '#3a92ff',
		'B': '#2f7fe0',
		'C': '#9b7bc4',
		'D': '#cc6a1f',
		'F': '#e0297a',
		'N/A': '#6a4f8e'
	};
	return colors[grade] || '#6a4f8e';
};

/**
 * Format a value for display
 * @param {number} value - Dynasty value
 * @returns {string} - Formatted value string
 */
export const formatValue = (value) => {
	if (value >= 1000) {
		return `${Math.round(value / 1000)}k`;
	}
	if (value <= -1000) {
		return `${Math.round(value / 1000)}k`;
	}
	return Math.round(value).toString();
};

/**
 * Get formatted draft name based on year
 * @param {number|string} year - Draft year
 * @returns {string} - Formatted draft name
 */
export const getDraftName = (year) => {
	const yearNum = parseInt(year);
	if (yearNum === 2021) {
		return `Startup Draft ${year}`;
	}
	return `Rookie Draft ${year}`;
};

/**
 * Get draft type display name
 * @param {number|string} year - Draft year
 * @returns {string} - Draft type display name
 */
export const getDraftTypeDisplay = (year) => {
	const yearNum = parseInt(year);
	if (yearNum === 2021) {
		return 'Snake';
	}
	return 'Linear';
};
