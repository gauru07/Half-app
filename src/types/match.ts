/**
 * Match Data Types
 * Extended match types for local storage and integrity checks
 */

export type MatchStatus = 'DRAFT' | 'LIVE' | 'COMPLETED' | 'LOCKED';

export interface StoredMatch {
  id: string;
  matchStatus: MatchStatus;
  tournamentEndDateUTC: string; // ISO 8601 format
  autoDeleteAfterUTC: string; // ISO 8601 format (tournamentEndDateUTC + 2 days)
  createdAtUTC: string; // ISO 8601 format
  lastModifiedUTC: string; // ISO 8601 format
  isQuarantined?: boolean; // For corrupt matches
  quarantineReason?: string;
  // Match data will be stored here (teams, innings, etc.)
  // For now, minimal structure
  [key: string]: any;
}

export interface MatchStorageState {
  matches: StoredMatch[];
  lastActiveMatchId: string | null;
}

export interface IntegrityCheckResult {
  isValid: boolean;
  error: string | null;
  liveMatches: StoredMatch[];
}
