/**
 * Match State Management
 * Manages match lifecycle and state
 */

import { create } from 'zustand';
import type { MatchState, MatchStatus } from '../types/matchState';
import { getMatchStorageState, saveMatches, setLastActiveMatchId } from '../utils/matchStorage';
import type { StoredMatch } from '../types/match';

interface MatchStore {
  matches: StoredMatch[];
  currentMatch: MatchState | null;
  lastActiveMatchId: string | null;
  
  // Actions
  loadMatches: () => void;
  createNewMatch: () => string; // Returns match ID
  loadMatch: (matchId: string) => boolean;
  updateMatchStatus: (matchId: string, status: MatchStatus) => void;
  setLastActiveMatch: (matchId: string | null) => void;
}

export const useMatchStore = create<MatchStore>()((set, get) => ({
  matches: [],
  currentMatch: null,
  lastActiveMatchId: null,

  loadMatches: () => {
    const storage = getMatchStorageState();
    set({
      matches: storage.matches,
      lastActiveMatchId: storage.lastActiveMatchId,
    });
  },

  createNewMatch: () => {
    const matchId = `match_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const currentDateUTC = new Date().toISOString();
    
    // Create new match with DRAFT status
    const newMatch: StoredMatch = {
      id: matchId,
      matchStatus: 'DRAFT',
      tournamentEndDateUTC: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
      autoDeleteAfterUTC: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000).toISOString(), // 9 days from now (tournamentEnd + 2)
      createdAtUTC: currentDateUTC,
      lastModifiedUTC: currentDateUTC,
    };

    // Get current matches from storage (not just state) to ensure we have latest
    const storage = getMatchStorageState();
    const currentMatches = storage.matches;
    const updatedMatches = [...currentMatches, newMatch];
    
    // Save to storage FIRST
    saveMatches(updatedMatches);
    setLastActiveMatchId(matchId);
    
    // Then update state
    set({
      matches: updatedMatches,
      lastActiveMatchId: matchId,
    });

    // Verify it was saved
    const verifyStorage = getMatchStorageState();
    const savedMatch = verifyStorage.matches.find(m => m.id === matchId);
    if (!savedMatch) {
      console.error('❌ Match was not saved to storage!');
    } else {
      console.log('✅ Created new match:', matchId);
      console.log('✅ Verified in storage');
    }
    
    return matchId;
  },

  loadMatch: (matchId: string) => {
    const match = get().matches.find(m => m.id === matchId);
    if (!match) {
      return false;
    }

    // Convert StoredMatch to MatchState
    // For now, create minimal MatchState
    // In production, match data will be fully populated
    const matchState: MatchState = {
      meta: {
        id: match.id,
        name: `Match ${match.id.substring(0, 8)}`,
        createdAtUTC: match.createdAtUTC,
        lastModifiedUTC: match.lastModifiedUTC,
        tournamentEndDateUTC: match.tournamentEndDateUTC,
        autoDeleteAfterUTC: match.autoDeleteAfterUTC,
      },
      access: {
        createdBy: 'current_user',
        userId: 'current_user',
      },
      setup: {
        oversPerInnings: 20,
        powerplayOvers: 6,
        maxOversPerBowler: 4,
        localRules: {
          deadBall: false,
          overCancellation: false,
          localWicket: false,
        },
        safetyOptions: {
          undo: true,
          freezeScoring: false,
          confirmations: true,
        },
        isLocked: match.matchStatus !== 'DRAFT',
      },
      teamToss: null,
      innings: [null, null],
      currentInningsIndex: null,
      matchStatus: match.matchStatus,
      auditLog: [],
      snapshots: [],
    };

    set({
      currentMatch: matchState,
      lastActiveMatchId: matchId,
    });
    setLastActiveMatchId(matchId);

    return true;
  },

  updateMatchStatus: (matchId: string, status: MatchStatus) => {
    const matches = get().matches.map(m => 
      m.id === matchId 
        ? { ...m, matchStatus: status, lastModifiedUTC: new Date().toISOString() }
        : m
    );
    saveMatches(matches);
    set({ matches });
  },

  setLastActiveMatch: (matchId: string | null) => {
    setLastActiveMatchId(matchId);
    set({ lastActiveMatchId: matchId });
  },
}));
