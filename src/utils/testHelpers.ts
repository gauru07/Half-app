/**
 * Test Helpers for CreaseCast
 * Exposed globally as `creasecastTest` for browser console debugging
 */

import { getMatchStorageState, saveMatches, setLastActiveMatchId } from './matchStorage';
import type { StoredMatch } from '../types/match';

export const creasecastTest = {
  /**
   * Clear all local storage data
   */
  clearAll: () => {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('creasecast_')) {
        localStorage.removeItem(key);
      }
    });
    console.log('✅ Cleared all CreaseCast data');
  },

  /**
   * Create a test match directly
   */
  createTestMatch: () => {
    const matchId = `match_${Date.now()}`;
    const currentDateUTC = new Date().toISOString();
    
    const newMatch: StoredMatch = {
      id: matchId,
      matchStatus: 'DRAFT',
      tournamentEndDateUTC: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      autoDeleteAfterUTC: new Date(Date.now() + 9 * 24 * 60 * 60 * 1000).toISOString(),
      createdAtUTC: currentDateUTC,
      lastModifiedUTC: currentDateUTC,
    };

    const storage = getMatchStorageState();
    const updatedMatches = [...storage.matches, newMatch];
    saveMatches(updatedMatches);
    setLastActiveMatchId(matchId);

    console.log('✅ Created test match:', matchId);
    console.log('Match details:', newMatch);
    return matchId;
  },

  /**
   * List all matches
   */
  listMatches: () => {
    const storage = getMatchStorageState();
    console.log('📋 All matches:', storage.matches);
    console.log('Last active match ID:', storage.lastActiveMatchId);
    return storage.matches;
  },

  /**
   * Get match by ID
   */
  getMatch: (matchId: string) => {
    const storage = getMatchStorageState();
    const match = storage.matches.find(m => m.id === matchId);
    if (match) {
      console.log('✅ Found match:', match);
      return match;
    } else {
      console.log('❌ Match not found:', matchId);
      console.log('Available matches:', storage.matches.map(m => m.id));
      return null;
    }
  },

  /**
   * Delete a match
   */
  deleteMatch: (matchId: string) => {
    const storage = getMatchStorageState();
    const updatedMatches = storage.matches.filter(m => m.id !== matchId);
    saveMatches(updatedMatches);
    console.log('✅ Deleted match:', matchId);
    console.log('Remaining matches:', updatedMatches.length);
  },

  /**
   * Set match status
   */
  setMatchStatus: (matchId: string, status: 'DRAFT' | 'LIVE' | 'COMPLETED' | 'LOCKED') => {
    const storage = getMatchStorageState();
    const match = storage.matches.find(m => m.id === matchId);
    if (!match) {
      console.log('❌ Match not found:', matchId);
      return;
    }
    match.matchStatus = status;
    match.lastModifiedUTC = new Date().toISOString();
    saveMatches(storage.matches);
    console.log('✅ Updated match status:', matchId, '→', status);
  },

  /**
   * Check access state
   */
  checkAccess: () => {
    const accessState = localStorage.getItem('creasecast_accessState');
    if (accessState) {
      const parsed = JSON.parse(accessState);
      console.log('✅ Access state:', parsed);
      const isExpired = new Date() > new Date(parsed.expiryDateUTC);
      console.log('Access expired?', isExpired);
      return parsed;
    } else {
      console.log('❌ No access state found');
      return null;
    }
  },

  /**
   * Debug match creation flow
   */
  debugMatchCreation: () => {
    console.log('🔍 Debugging match creation...');
    
    // Check access
    const access = creasecastTest.checkAccess();
    if (!access) {
      console.log('❌ No access state - cannot create match');
      return;
    }
    
    const isExpired = new Date() > new Date(access.expiryDateUTC);
    if (isExpired) {
      console.log('⚠️ Access expired - match creation may be blocked');
    }
    
    // Check existing matches
    const storage = getMatchStorageState();
    const liveMatches = storage.matches.filter(m => m.matchStatus === 'LIVE');
    const draftMatches = storage.matches.filter(m => m.matchStatus === 'DRAFT');
    
    console.log('📊 Current matches:');
    console.log('  - LIVE:', liveMatches.length, liveMatches.map(m => m.id));
    console.log('  - DRAFT:', draftMatches.length, draftMatches.map(m => m.id));
    console.log('  - Total:', storage.matches.length);
    
    if (liveMatches.length > 0) {
      console.log('⚠️ There is a LIVE match - new match creation may be blocked');
    }
    
    // Try to create a match
    console.log('🔄 Attempting to create test match...');
    const matchId = creasecastTest.createTestMatch();
    
    // Verify it was created
    setTimeout(() => {
      const created = creasecastTest.getMatch(matchId);
      if (created) {
        console.log('✅ Match creation successful!');
        console.log('💡 You can now navigate to match-setup with this matchId:', matchId);
      } else {
        console.log('❌ Match creation failed - match not found after creation');
      }
    }, 100);
    
    return matchId;
  },

  /**
   * Force navigate to match setup (for testing)
   */
  navigateToMatchSetup: (matchId?: string) => {
    const targetMatchId = matchId || creasecastTest.createTestMatch();
    console.log('🔄 Navigating to match setup with matchId:', targetMatchId);
    
    // Store matchId in a way the app can access
    sessionStorage.setItem('creasecast_test_matchId', targetMatchId);
    
    // Reload the page to trigger navigation
    console.log('💡 Reload the page, then check sessionStorage for matchId');
    console.log('💡 Or manually navigate by updating App.tsx state');
    
    return targetMatchId;
  },

  /**
   * Show all storage keys
   */
  showStorage: () => {
    const keys = Object.keys(localStorage);
    const creasecastKeys = keys.filter(k => k.startsWith('creasecast_'));
    console.log('📦 CreaseCast storage keys:', creasecastKeys);
    creasecastKeys.forEach(key => {
      try {
        const value = localStorage.getItem(key);
        const parsed = JSON.parse(value || '{}');
        console.log(`  ${key}:`, parsed);
      } catch (e) {
        const value = localStorage.getItem(key);
        console.log(`  ${key}:`, value);
      }
    });
  },

  /**
   * Help message
   */
  help: () => {
    console.log(`
🔧 CreaseCast Test Helpers

Available commands:
  creasecastTest.clearAll()              - Clear all CreaseCast data
  creasecastTest.createTestMatch()        - Create a test match
  creasecastTest.listMatches()            - List all matches
  creasecastTest.getMatch(matchId)        - Get match by ID
  creasecastTest.deleteMatch(matchId)     - Delete a match
  creasecastTest.setMatchStatus(id, status) - Set match status
  creasecastTest.checkAccess()            - Check access state
  creasecastTest.debugMatchCreation()     - Debug match creation flow
  creasecastTest.navigateToMatchSetup()   - Create match and prepare navigation
  creasecastTest.showStorage()            - Show all storage keys
  creasecastTest.help()                   - Show this help

Example:
  creasecastTest.debugMatchCreation()
    `);
  },
};

// Auto-show help on load
if (typeof window !== 'undefined') {
  (window as any).creasecastTest = creasecastTest;
  console.log('✅ CreaseCast test helpers loaded! Type creasecastTest.help() for commands.');
}
