/**
 * Team & Toss Data Model
 * Mandatory structure for team and toss configuration
 */

export type PlayerRole = 'BAT' | 'BOWL' | 'AR' | 'WK'; // Batsman, Bowler, All-Rounder, Wicket-Keeper
export type TossDecision = 'BAT' | 'BOWL';

export interface Player {
  id: string;
  name: string;
  jerseyNumber?: number;
  role?: PlayerRole;
}

export interface Team {
  id: string;
  name: string;
  squad: Player[]; // All players in squad
  playingXI: string[]; // IDs of players in Playing XI
}

export interface TeamTossData {
  teams: {
    teamA: Team;
    teamB: Team;
  };
  toss: {
    winnerTeamId: string | null; // teamA.id or teamB.id
    decision: TossDecision | null;
  };
  derived: {
    battingFirstTeamId: string | null;
    bowlingFirstTeamId: string | null;
  };
  system: {
    editable: boolean;
    confirmedAtUTC: string | null; // ISO 8601
  };
}

export interface TeamTossValidation {
  isValid: boolean;
  errors: {
    teamAName?: string;
    teamBName?: string;
    teamAPlayingXI?: string;
    teamBPlayingXI?: string;
    tossWinner?: string;
    tossDecision?: string;
  };
  warnings: string[];
}
