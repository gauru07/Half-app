/**
 * Root Match State Structure
 * Mandatory structure for all match data
 */

export interface MatchMeta {
  id: string;
  name: string;
  createdAtUTC: string;
  lastModifiedUTC: string;
  tournamentEndDateUTC: string;
  autoDeleteAfterUTC: string;
}

export interface MatchAccess {
  createdBy: string;
  userId: string;
}

export interface MatchSetup {
  oversPerInnings: number;
  powerplayOvers: number;
  maxOversPerBowler: number;
  localRules: {
    deadBall: boolean;
    overCancellation: boolean;
    localWicket: boolean;
  };
  safetyOptions: {
    undo: boolean;
    freezeScoring: boolean;
    confirmations: boolean;
  };
  isLocked: boolean; // Locked once match goes LIVE
}

export interface Team {
  id: string;
  name: string;
  players: Player[];
}

export interface Player {
  id: string;
  name: string;
}

export interface TeamToss {
  teamA: Team;
  teamB: Team;
  tossWinner: string | null; // team id
  tossDecision: 'bat' | 'bowl' | null;
  battingFirstTeam: string | null; // derived
  bowlingFirstTeam: string | null; // derived
}

export interface Innings {
  id: string;
  battingTeamId: string;
  bowlingTeamId: string;
  totalRuns: number;
  totalWickets: number;
  totalOvers: number;
  isComplete: boolean;
  // Full innings data will be stored here
  [key: string]: any;
}

export type MatchStatus = 'DRAFT' | 'LIVE' | 'COMPLETED' | 'LOCKED';

export interface MatchState {
  meta: MatchMeta;
  access: MatchAccess;
  setup: MatchSetup;
  teamToss: TeamToss | null;
  innings: [Innings | null, Innings | null];
  currentInningsIndex: 0 | 1 | null;
  matchStatus: MatchStatus;
  auditLog: any[]; // Local only
  snapshots: any[]; // After every over
}

export interface StoredMatchState extends MatchState {
  tournamentEndDateUTC: string;
  autoDeleteAfterUTC: string;
}
