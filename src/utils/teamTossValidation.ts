/**
 * Team & Toss Validation Logic
 * Ensures all requirements are met before going LIVE
 */

import type { TeamTossData, TeamTossValidation } from '../types/teamToss';

const MIN_PLAYING_XI = 6; // Minimum players required
const MAX_PLAYING_XI = 11; // Maximum players allowed

export function validateTeamToss(data: TeamTossData): TeamTossValidation {
  const errors: TeamTossValidation['errors'] = {};
  const warnings: string[] = [];

  // Validate Team A
  if (!data.teams.teamA.name || data.teams.teamA.name.trim().length === 0) {
    errors.teamAName = 'Team A name is required';
  }

  if (data.teams.teamA.playingXI.length < MIN_PLAYING_XI) {
    errors.teamAPlayingXI = `Team A must have at least ${MIN_PLAYING_XI} players in Playing XI`;
  }

  if (data.teams.teamA.playingXI.length > MAX_PLAYING_XI) {
    errors.teamAPlayingXI = `Team A cannot have more than ${MAX_PLAYING_XI} players in Playing XI`;
  }

  // Validate Team B
  if (!data.teams.teamB.name || data.teams.teamB.name.trim().length === 0) {
    errors.teamBName = 'Team B name is required';
  }

  if (data.teams.teamB.playingXI.length < MIN_PLAYING_XI) {
    errors.teamBPlayingXI = `Team B must have at least ${MIN_PLAYING_XI} players in Playing XI`;
  }

  if (data.teams.teamB.playingXI.length > MAX_PLAYING_XI) {
    errors.teamBPlayingXI = `Team B cannot have more than ${MAX_PLAYING_XI} players in Playing XI`;
  }

  // Validate Toss
  if (!data.toss.winnerTeamId) {
    errors.tossWinner = 'Toss winner must be selected';
  }

  if (!data.toss.decision) {
    errors.tossDecision = 'Bat/Bowl decision must be selected';
  }

  // Warnings
  if (data.teams.teamA.playingXI.length < MAX_PLAYING_XI) {
    warnings.push(`Team A has ${data.teams.teamA.playingXI.length} players (recommended: ${MAX_PLAYING_XI})`);
  }

  if (data.teams.teamB.playingXI.length < MAX_PLAYING_XI) {
    warnings.push(`Team B has ${data.teams.teamB.playingXI.length} players (recommended: ${MAX_PLAYING_XI})`);
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

/**
 * Derive batting and bowling teams from toss
 */
export function deriveTeamsFromToss(
  winnerTeamId: string,
  decision: 'BAT' | 'BOWL',
  teamAId: string,
  teamBId: string
): { battingFirstTeamId: string; bowlingFirstTeamId: string } {
  if (decision === 'BAT') {
    // Winner bats first
    return {
      battingFirstTeamId: winnerTeamId,
      bowlingFirstTeamId: winnerTeamId === teamAId ? teamBId : teamAId,
    };
  } else {
    // Winner bowls first (other team bats)
    return {
      battingFirstTeamId: winnerTeamId === teamAId ? teamBId : teamAId,
      bowlingFirstTeamId: winnerTeamId,
    };
  }
}
