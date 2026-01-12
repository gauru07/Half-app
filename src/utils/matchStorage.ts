/**
 * Match Local Storage Management
 * Handles storing and retrieving matches from local storage
 */

import type { StoredMatch, MatchStorageState } from '../types/match';

const MATCH_STORAGE_KEY = 'creasecast_matches';
const LAST_ACTIVE_MATCH_KEY = 'creasecast_lastActiveMatchId';

/**
 * Save matches to local storage
 */
export function saveMatches(matches: StoredMatch[]): void {
  try {
    const serialized = JSON.stringify(matches);
    localStorage.setItem(MATCH_STORAGE_KEY, serialized);
  } catch (error) {
    console.error('Failed to save matches:', error);
    throw new Error('Failed to save matches');
  }
}

/**
 * Load matches from local storage
 * Returns empty array if not found or corrupted
 */
export function loadMatches(): StoredMatch[] {
  try {
    const serialized = localStorage.getItem(MATCH_STORAGE_KEY);
    if (!serialized) {
      return [];
    }
    
    const matches: StoredMatch[] = JSON.parse(serialized);
    
    // Validate and filter out corrupt matches
    const validMatches: StoredMatch[] = [];
    const corruptMatches: StoredMatch[] = [];
    
    for (const match of matches) {
      if (isValidMatch(match)) {
        validMatches.push(match);
      } else {
        // Quarantine corrupt match
        const quarantinedMatch: StoredMatch = Object.assign(
          {},
          match as Partial<StoredMatch>,
          {
            isQuarantined: true,
            quarantineReason: 'Invalid match structure',
          }
        ) as StoredMatch;
        corruptMatches.push(quarantinedMatch);
      }
    }
    
    // Save back valid matches only
    if (corruptMatches.length > 0) {
      console.warn(`Quarantined ${corruptMatches.length} corrupt matches`);
      // Optionally save quarantined matches separately
      saveQuarantinedMatches(corruptMatches);
    }
    
    return validMatches;
  } catch (error) {
    console.error('Failed to load matches:', error);
    // Return empty array on failure
    return [];
  }
}

function saveQuarantinedMatches(matches: StoredMatch[]): void {
  try {
    const serialized = JSON.stringify(matches);
    localStorage.setItem('creasecast_quarantined_matches', serialized);
  } catch (error) {
    console.error('Failed to save quarantined matches:', error);
  }
}

/**
 * Get last active match ID
 */
export function getLastActiveMatchId(): string | null {
  return localStorage.getItem(LAST_ACTIVE_MATCH_KEY);
}

/**
 * Set last active match ID
 */
export function setLastActiveMatchId(matchId: string | null): void {
  if (matchId) {
    localStorage.setItem(LAST_ACTIVE_MATCH_KEY, matchId);
  } else {
    localStorage.removeItem(LAST_ACTIVE_MATCH_KEY);
  }
}

/**
 * Get complete match storage state
 */
export function getMatchStorageState(): MatchStorageState {
  return {
    matches: loadMatches(),
    lastActiveMatchId: getLastActiveMatchId(),
  };
}

/**
 * Clear all matches
 */
export function clearAllMatches(): void {
  localStorage.removeItem(MATCH_STORAGE_KEY);
  localStorage.removeItem(LAST_ACTIVE_MATCH_KEY);
  localStorage.removeItem('creasecast_quarantined_matches');
}

/**
 * Validate match structure
 */
function isValidMatch(match: any): match is StoredMatch {
  return (
    typeof match === 'object' &&
    match !== null &&
    typeof match.id === 'string' &&
    typeof match.matchStatus === 'string' &&
    ['DRAFT', 'LIVE', 'COMPLETED', 'LOCKED'].includes(match.matchStatus) &&
    typeof match.tournamentEndDateUTC === 'string' &&
    typeof match.autoDeleteAfterUTC === 'string' &&
    typeof match.createdAtUTC === 'string' &&
    typeof match.lastModifiedUTC === 'string'
  );
}
