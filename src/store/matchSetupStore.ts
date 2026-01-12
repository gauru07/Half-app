/**
 * Match Setup Store
 * Manages match setup state with auto-save
 */

import { create } from 'zustand';
import type { MatchSetup } from '../types/matchSetup';
import { validateMatchSetup } from '../utils/matchSetupValidation';
import { getMatchStorageState } from '../utils/matchStorage';

const MATCH_SETUP_STORAGE_KEY = 'creasecast_matchSetup_';

interface MatchSetupStore {
  setup: MatchSetup | null;
  matchId: string | null;
  isLoading: boolean;
  validation: ReturnType<typeof validateMatchSetup> | null;

  // Actions
  loadSetup: (matchId: string) => boolean;
  updateMeta: (meta: Partial<MatchSetup['meta']>) => void;
  updateFormat: (format: Partial<MatchSetup['format']>) => void;
  updateRules: (rules: Partial<MatchSetup['rules']>) => void;
  updateSafety: (safety: Partial<MatchSetup['safety']>) => void;
  updateBranding: (branding: Partial<MatchSetup['branding']>) => void;
  lockSetup: () => boolean; // Returns true if successful
  validate: () => void;
}

function getDefaultMatchSetup(_matchId: string): MatchSetup {
  const now = new Date().toISOString();
  return {
    meta: {
      matchName: '',
      tournamentName: '',
      ground: '',
      location: '',
    },
    format: {
      oversPerInnings: 20,
      powerplayOvers: 6,
      maxOversPerBowler: 4,
    },
    rules: {
      overCancellationEnabled: false,
      overCancellationAfterNoBalls: 0,
      deadBallAllowed: true,
      localRuleWicketAllowed: false,
    },
    safety: {
      undoAllowed: true,
      confirmBeforeEndOver: true,
      confirmBeforeEndInnings: true,
      freezeScoringAllowed: false,
    },
    branding: {
      showAppWatermark: true,
      tournamentDisplayName: '',
      streamDisplayName: '',
      organizerLogo: null,
    },
    system: {
      editable: true,
      lockedAtUTC: null,
      lastSavedUTC: now,
    },
  };
}

function saveSetupToStorage(matchId: string, setup: MatchSetup): void {
  try {
    const key = `${MATCH_SETUP_STORAGE_KEY}${matchId}`;
    const serialized = JSON.stringify(setup);
    localStorage.setItem(key, serialized);
  } catch (error) {
    console.error('Failed to save match setup:', error);
  }
}

function loadSetupFromStorage(matchId: string): MatchSetup | null {
  try {
    const key = `${MATCH_SETUP_STORAGE_KEY}${matchId}`;
    const serialized = localStorage.getItem(key);
    if (!serialized) {
      return null;
    }
    return JSON.parse(serialized) as MatchSetup;
  } catch (error) {
    console.error('Failed to load match setup:', error);
    return null;
  }
}

export const useMatchSetupStore = create<MatchSetupStore>()((set, get) => ({
  setup: null,
  matchId: null,
  isLoading: false,
  validation: null,

  loadSetup: (matchId: string) => {
    console.log('MatchSetupStore: Loading setup for matchId:', matchId);
    
    // Check if match exists and is DRAFT
    const storage = getMatchStorageState();
    const match = storage.matches.find(m => m.id === matchId);
    
    console.log('MatchSetupStore: Match found:', match);
    
    if (!match) {
      console.warn('MatchSetupStore: Match not found');
      return false;
    }
    
    if (match.matchStatus !== 'DRAFT') {
      console.warn('MatchSetupStore: Match not in DRAFT status:', match.matchStatus);
      return false;
    }

    // Load setup from storage or create default
    let setup = loadSetupFromStorage(matchId);
    if (!setup) {
      console.log('MatchSetupStore: Creating default setup');
      setup = getDefaultMatchSetup(matchId);
      saveSetupToStorage(matchId, setup);
    } else {
      console.log('MatchSetupStore: Loaded setup from storage');
    }

    const validation = validateMatchSetup(setup);
    console.log('MatchSetupStore: Validation result:', validation.isValid);

    set({
      setup,
      matchId,
      validation,
    });

    return true;
  },

  updateMeta: (meta: Partial<MatchSetup['meta']>) => {
    const { setup, matchId } = get();
    if (!setup || !matchId || !setup.system.editable) return;

    const updatedSetup: MatchSetup = {
      ...setup,
      meta: { ...setup.meta, ...meta },
      system: {
        ...setup.system,
        lastSavedUTC: new Date().toISOString(),
      },
    };

    saveSetupToStorage(matchId, updatedSetup);
    const validation = validateMatchSetup(updatedSetup);

    set({
      setup: updatedSetup,
      validation,
    });
  },

  updateFormat: (format: Partial<MatchSetup['format']>) => {
    const { setup, matchId } = get();
    if (!setup || !matchId || !setup.system.editable) return;

    const updatedSetup: MatchSetup = {
      ...setup,
      format: { ...setup.format, ...format },
      system: {
        ...setup.system,
        lastSavedUTC: new Date().toISOString(),
      },
    };

    saveSetupToStorage(matchId, updatedSetup);
    const validation = validateMatchSetup(updatedSetup);

    set({
      setup: updatedSetup,
      validation,
    });
  },

  updateRules: (rules: Partial<MatchSetup['rules']>) => {
    const { setup, matchId } = get();
    if (!setup || !matchId || !setup.system.editable) return;

    const updatedSetup: MatchSetup = {
      ...setup,
      rules: { ...setup.rules, ...rules },
      system: {
        ...setup.system,
        lastSavedUTC: new Date().toISOString(),
      },
    };

    saveSetupToStorage(matchId, updatedSetup);
    const validation = validateMatchSetup(updatedSetup);

    set({
      setup: updatedSetup,
      validation,
    });
  },

  updateSafety: (safety: Partial<MatchSetup['safety']>) => {
    const { setup, matchId } = get();
    if (!setup || !matchId || !setup.system.editable) return;

    const updatedSetup: MatchSetup = {
      ...setup,
      safety: { ...setup.safety, ...safety },
      system: {
        ...setup.system,
        lastSavedUTC: new Date().toISOString(),
      },
    };

    saveSetupToStorage(matchId, updatedSetup);
    const validation = validateMatchSetup(updatedSetup);

    set({
      setup: updatedSetup,
      validation,
    });
  },

  updateBranding: (branding: Partial<MatchSetup['branding']>) => {
    const { setup, matchId } = get();
    if (!setup || !matchId || !setup.system.editable) return;

    const updatedSetup: MatchSetup = {
      ...setup,
      branding: { ...setup.branding, ...branding },
      system: {
        ...setup.system,
        lastSavedUTC: new Date().toISOString(),
      },
    };

    saveSetupToStorage(matchId, updatedSetup);
    const validation = validateMatchSetup(updatedSetup);

    set({
      setup: updatedSetup,
      validation,
    });
  },

  lockSetup: () => {
    const { setup, matchId } = get();
    if (!setup || !matchId || !setup.system.editable) {
      console.warn('MatchSetupStore: Cannot lock setup - invalid state');
      return false;
    }

    const validation = validateMatchSetup(setup);
    if (!validation.isValid) {
      console.warn('MatchSetupStore: Cannot lock setup - validation failed', validation.errors);
      return false;
    }

    const now = new Date().toISOString();
    const lockedSetup: MatchSetup = {
      ...setup,
      system: {
        editable: false,
        lockedAtUTC: now,
        lastSavedUTC: now,
      },
    };

    saveSetupToStorage(matchId, lockedSetup);

    // DO NOT update match status to LIVE here
    // Match stays DRAFT until Team & Toss is confirmed
    // The match will be set to LIVE in TeamToss component

    set({
      setup: lockedSetup,
    });

    console.log('MatchSetupStore: Setup locked successfully, match stays DRAFT');
    return true;
  },

  validate: () => {
    const { setup } = get();
    if (!setup) return;

    const validation = validateMatchSetup(setup);
    set({ validation });
  },
}));
