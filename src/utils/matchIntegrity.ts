/**
 * Match State Integrity Checks
 * Ensures data consistency and prevents illegal states
 */

import type { StoredMatch, IntegrityCheckResult } from '../types/match';

/**
 * Perform integrity check on all matches
 * Rules:
 * - Maximum 1 LIVE match allowed
 * - 0 LIVE matches is valid
 * - More than 1 LIVE match is invalid
 */
export function checkMatchIntegrity(matches: StoredMatch[]): IntegrityCheckResult {
  const liveMatches = matches.filter(m => m.matchStatus === 'LIVE');
  
  // Check for invalid state: more than 1 LIVE match
  if (liveMatches.length > 1) {
    return {
      isValid: false,
      error: `Data integrity issue detected: ${liveMatches.length} LIVE matches found. Only 1 LIVE match is allowed.`,
      liveMatches,
    };
  }
  
  // Valid state: 0 or 1 LIVE matches
  return {
    isValid: true,
    error: null,
    liveMatches,
  };
}
