/**
 * Match Auto-Cleanup Logic
 * Handles automatic deletion of expired matches
 */

import type { StoredMatch } from '../types/match';

export interface CleanupResult {
  matchesToDelete: StoredMatch[];
  matchesToKeep: StoredMatch[];
  deletedCount: number;
}

/**
 * Check if a match should be auto-deleted
 * Matches are deleted if currentDateUTC > autoDeleteAfterUTC
 */
export function shouldDeleteMatch(match: StoredMatch, currentDateUTC: Date): boolean {
  const autoDeleteDate = new Date(match.autoDeleteAfterUTC);
  return currentDateUTC > autoDeleteDate;
}

/**
 * Perform cleanup on all matches
 * Returns matches to delete and matches to keep
 */
export function performMatchCleanup(matches: StoredMatch[]): CleanupResult {
  const currentDateUTC = new Date();
  const matchesToDelete: StoredMatch[] = [];
  const matchesToKeep: StoredMatch[] = [];

  for (const match of matches) {
    if (shouldDeleteMatch(match, currentDateUTC)) {
      matchesToDelete.push(match);
    } else {
      matchesToKeep.push(match);
    }
  }

  return {
    matchesToDelete,
    matchesToKeep,
    deletedCount: matchesToDelete.length,
  };
}

/**
 * Export match data as text (for backup before deletion)
 */
export function exportMatchAsText(match: StoredMatch): string {
  const lines: string[] = [];
  
  lines.push(`Match ID: ${match.id}`);
  lines.push(`Status: ${match.matchStatus}`);
  lines.push(`Created: ${match.createdAtUTC}`);
  lines.push(`Tournament End: ${match.tournamentEndDateUTC}`);
  lines.push(`Auto-Delete After: ${match.autoDeleteAfterUTC}`);
  lines.push(`---`);
  lines.push(`Full Match Data (JSON):`);
  lines.push(JSON.stringify(match, null, 2));
  
  return lines.join('\n');
}

/**
 * Export multiple matches as text
 */
export function exportMatchesAsText(matches: StoredMatch[]): string {
  return matches.map(match => exportMatchAsText(match)).join('\n\n==========\n\n');
}
