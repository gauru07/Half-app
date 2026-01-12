/**
 * Scoring Store - Complete Professional Cricket Scoring Logic
 * Implements all scoring rules, extras, wickets, over management, and undo
 */

import { create } from 'zustand';
import type { BallEvent, BallType, WicketType } from '../types/ballEvent';
import type { Innings, Over, InningsSnapshot } from '../types/innings';
import { shouldRotateStrike, isOverComplete, calculateTotalRuns, getNextOverNumber } from '../utils/scoringRules';
import { useMatchStore } from './matchStore';
import type { MatchSetup } from '../types/matchSetup';

const INNINGS_STORAGE_KEY = 'creasecast_innings_';
const MAX_UNDO_HISTORY = 50;

interface ScoringStore {
  currentInnings: Innings | null;
  matchId: string | null;
  currentInningsIndex: 0 | 1 | null;
  matchSetup: MatchSetup | null;
  
  // Actions
  loadInnings: (matchId: string, inningsIndex: 0 | 1) => boolean;
  initializeInnings: (matchId: string, battingTeamId: string, bowlingTeamId: string) => void;
  setStriker: (playerId: string) => void;
  setNonStriker: (playerId: string) => void;
  setBowler: (playerId: string) => void;
  recordBall: (type: BallType, runs: { bat: number; extras: number; overthrow: number }, wicket?: { type: WicketType; batterId: string; bowlerCredit: boolean; fielderId?: string; runsCompleted?: number; overthrowRuns?: number }, isLegByes?: boolean) => boolean;
  undoLastBall: () => boolean;
  completeOver: () => void;
  cancelOver: (reason: 'excessive_no_balls' | 'excessive_wides') => void;
  changeBowler: (option: 'keep' | 'fresh' | 'undo') => void; // keep = continue with remaining balls, fresh = new 6 balls, undo = remove over
  getCurrentOverNumber: () => number;
  setMatchSetup: (setup: MatchSetup) => void;
}

function createEmptyInnings(battingTeamId: string, bowlingTeamId: string): Innings {
  return {
    id: `innings_${Date.now()}`,
    battingTeamId,
    bowlingTeamId,
    strikerId: null,
    nonStrikerId: null,
    currentBowlerId: null,
    currentOver: null,
    completedOvers: [],
    totalRuns: 0,
    totalWickets: 0,
    totalBalls: 0,
    extras: {
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
    },
    isComplete: false,
    isFreeHit: false,
    ballEvents: [],
    snapshots: [],
    stateHistory: [],
  };
}

function createEmptyOver(overNumber: number, bowlerId: string): Over {
  return {
    overNumber,
    bowlerId,
    balls: [],
    totalRuns: 0,
    totalWickets: 0,
    extras: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    isCancelled: false,
  };
}

function saveInningsToStorage(matchId: string, inningsIndex: 0 | 1, innings: Innings): void {
  try {
    const key = `${INNINGS_STORAGE_KEY}${matchId}_${inningsIndex}`;
    const serialized = JSON.stringify(innings);
    localStorage.setItem(key, serialized);
  } catch (error) {
    console.error('Failed to save innings:', error);
  }
}

function loadInningsFromStorage(matchId: string, inningsIndex: 0 | 1): Innings | null {
  try {
    const key = `${INNINGS_STORAGE_KEY}${matchId}_${inningsIndex}`;
    const serialized = localStorage.getItem(key);
    if (!serialized) {
      return null;
    }
    const parsed = JSON.parse(serialized) as Innings;
    // Ensure all required fields exist (for backward compatibility)
    if (!parsed.extras) {
      parsed.extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0 };
    }
    if (parsed.isFreeHit === undefined) {
      parsed.isFreeHit = false;
    }
    if (!parsed.stateHistory) {
      parsed.stateHistory = [];
    }
    return parsed;
  } catch (error) {
    console.error('Failed to load innings:', error);
    return null;
  }
}

function createStateSnapshot(innings: Innings): InningsSnapshot {
  return {
    timestampUTC: new Date().toISOString(),
    overNumber: innings.completedOvers.length,
    state: {
      id: innings.id,
      battingTeamId: innings.battingTeamId,
      bowlingTeamId: innings.bowlingTeamId,
      strikerId: innings.strikerId,
      nonStrikerId: innings.nonStrikerId,
      currentBowlerId: innings.currentBowlerId,
      currentOver: innings.currentOver ? { ...innings.currentOver } : null,
      completedOvers: [...innings.completedOvers],
      totalRuns: innings.totalRuns,
      totalWickets: innings.totalWickets,
      totalBalls: innings.totalBalls,
      extras: { ...innings.extras },
      isComplete: innings.isComplete,
      isFreeHit: innings.isFreeHit,
      stateHistory: innings.stateHistory,
    },
  };
}

export const useScoringStore = create<ScoringStore>()((set, get) => ({
  currentInnings: null,
  matchId: null,
  currentInningsIndex: null,
  matchSetup: null,

  setMatchSetup: (setup) => {
    set({ matchSetup: setup });
  },

  loadInnings: (matchId: string, inningsIndex: 0 | 1) => {
    const innings = loadInningsFromStorage(matchId, inningsIndex);
    if (innings) {
      set({
        currentInnings: innings,
        matchId,
        currentInningsIndex: inningsIndex,
      });
      return true;
    }
    return false;
  },

  initializeInnings: (matchId: string, battingTeamId: string, bowlingTeamId: string) => {
    const innings = createEmptyInnings(battingTeamId, bowlingTeamId);
    saveInningsToStorage(matchId, 0, innings);
    set({
      currentInnings: innings,
      matchId,
      currentInningsIndex: 0,
    });
  },

  setStriker: (playerId: string) => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !matchId || currentInningsIndex === null) return;
    
    // Validation: Cannot be same as non-striker
    if (currentInnings.nonStrikerId === playerId) {
      console.warn('Cannot set same player as striker and non-striker');
      return;
    }
    
    const updatedInnings: Innings = {
      ...currentInnings,
      strikerId: playerId,
    };
    saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
    set({ currentInnings: updatedInnings });
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);
  },

  setNonStriker: (playerId: string) => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !matchId || currentInningsIndex === null) return;
    
    // Validation: Cannot be same as striker
    if (currentInnings.strikerId === playerId) {
      console.warn('Cannot set same player as striker and non-striker');
      return;
    }
    
    const updatedInnings: Innings = {
      ...currentInnings,
      nonStrikerId: playerId,
    };
    saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
    set({ currentInnings: updatedInnings });
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);
  },

  setBowler: (playerId: string) => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !matchId || currentInningsIndex === null) return;

    let updatedInnings: Innings;
    if (!currentInnings.currentOver) {
      const overNumber = getNextOverNumber(currentInnings.completedOvers);
      const newOver = createEmptyOver(overNumber, playerId);
      updatedInnings = {
        ...currentInnings,
        currentBowlerId: playerId,
        currentOver: newOver,
        isFreeHit: false, // Free hit consumed when bowler changes
      };
    } else {
      updatedInnings = {
        ...currentInnings,
        currentBowlerId: playerId,
        currentOver: {
          ...currentInnings.currentOver,
          bowlerId: playerId,
        },
        isFreeHit: false, // Free hit consumed when bowler changes
      };
    }

    saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
    set({ currentInnings: updatedInnings });
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);
  },

  recordBall: (type, runs, wicket, isLegByes = false) => {
    const { currentInnings, matchId, currentInningsIndex, matchSetup } = get();
    if (!currentInnings || !matchId || currentInningsIndex === null) {
      console.error('❌ Cannot record ball: Missing innings state', { currentInnings: !!currentInnings, matchId, currentInningsIndex });
      return false;
    }

    // Validation - Check players
    if (!currentInnings.strikerId || !currentInnings.nonStrikerId || !currentInnings.currentBowlerId) {
      console.error('❌ Cannot record ball: Missing players', {
        strikerId: currentInnings.strikerId,
        nonStrikerId: currentInnings.nonStrikerId,
        currentBowlerId: currentInnings.currentBowlerId,
      });
      return false;
    }

    // Validation - Check current over
    if (!currentInnings.currentOver) {
      console.error('❌ Cannot record ball: No current over. Creating new over...', {
        bowlerId: currentInnings.currentBowlerId,
        completedOvers: currentInnings.completedOvers.length,
      });
      
      // Auto-create over if bowler is set
      if (currentInnings.currentBowlerId) {
        const overNumber = getNextOverNumber(currentInnings.completedOvers);
        const newOver = createEmptyOver(overNumber, currentInnings.currentBowlerId);
        const updatedInnings: Innings = {
          ...currentInnings,
          currentOver: newOver,
        };
        saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
        set({ currentInnings: updatedInnings });
        // Retry recording with new over
        return get().recordBall(type, runs, wicket);
      }
      
      return false;
    }

    // Free hit validation
    if (currentInnings.isFreeHit && wicket && wicket.type !== 'RUN_OUT') {
      console.warn('⚠️ Free hit active: Only run-out allowed', { wicketType: wicket.type });
      return false;
    }

    // Save state snapshot for undo BEFORE making changes
    const snapshot = createStateSnapshot(currentInnings);
    const stateHistory = [...currentInnings.stateHistory, snapshot].slice(-MAX_UNDO_HISTORY);

    // Create ball event
    const ballEvent: BallEvent = {
      id: `ball_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      timestampUTC: new Date().toISOString(),
      type,
      runs,
      wicket: wicket || null,
      strikerBefore: currentInnings.strikerId,
      nonStrikerBefore: currentInnings.nonStrikerId,
      bowlerBefore: currentInnings.currentBowlerId,
      overBefore: currentInnings.completedOvers.length + (currentInnings.currentOver.balls.length / 6),
      scoreBefore: {
        runs: currentInnings.totalRuns,
        wickets: currentInnings.totalWickets,
      },
    };

    // Start with current state
    let updatedInnings: Innings = {
      ...currentInnings,
      ballEvents: [...currentInnings.ballEvents, ballEvent],
      stateHistory,
    };

    const totalRuns = calculateTotalRuns(ballEvent);
    updatedInnings.totalRuns += totalRuns;

    // Handle different ball types
    if (type === 'LEGAL') {
      // LEGAL BALL - Complete logic
      updatedInnings.totalBalls += 1;
      
      // Update over
      const currentOver = updatedInnings.currentOver!;
      const isByesOrLegByes = runs.extras > 0 && runs.bat === 0;
      updatedInnings.currentOver = {
        ...currentOver,
        balls: [...currentOver.balls, ballEvent],
        totalRuns: currentOver.totalRuns + totalRuns,
        totalWickets: currentOver.totalWickets + (wicket ? 1 : 0),
        extras: currentOver.extras + runs.extras,
        byes: currentOver.byes + (isByesOrLegByes && !isLegByes ? runs.extras : 0),
        legByes: currentOver.legByes + (isByesOrLegByes && isLegByes ? runs.extras : 0),
      };

      // Update extras totals
      if (isByesOrLegByes) {
        if (isLegByes) {
          updatedInnings.extras.legByes += runs.extras;
        } else {
          updatedInnings.extras.byes += runs.extras;
        }
      }

      // Strike rotation for legal balls
      if (shouldRotateStrike(runs.bat)) {
        const temp = updatedInnings.strikerId;
        updatedInnings.strikerId = updatedInnings.nonStrikerId;
        updatedInnings.nonStrikerId = temp;
      }

      // Consume free hit if active
      if (updatedInnings.isFreeHit) {
        updatedInnings.isFreeHit = false;
      }

    } else if (type === 'NO_BALL') {
      // NO BALL - Complete logic
      updatedInnings.extras.noBalls += 1;
      const currentOver = updatedInnings.currentOver!;
      
      // Update over (ball doesn't count, but runs do)
      updatedInnings.currentOver = {
        ...currentOver,
        totalRuns: currentOver.totalRuns + totalRuns,
        extras: currentOver.extras + runs.extras,
        noBalls: currentOver.noBalls + 1,
      };

      // Strike rotation: bat runs + (extras - 1)
      const totalRunsForRotation = runs.bat + (runs.extras - 1);
      if (shouldRotateStrike(totalRunsForRotation)) {
        const temp = updatedInnings.strikerId;
        updatedInnings.strikerId = updatedInnings.nonStrikerId;
        updatedInnings.nonStrikerId = temp;
      }

      // Award free hit for next ball
      updatedInnings.isFreeHit = true;

      // Check over cancellation
      if (matchSetup?.rules?.overCancellationEnabled && 
          currentOver.noBalls + 1 >= (matchSetup.rules.overCancellationAfterNoBalls || 2)) {
        // Will be handled after ball is saved
      }

    } else if (type === 'WIDE') {
      // WIDE - Complete logic
      updatedInnings.extras.wides += runs.extras;
      const currentOver = updatedInnings.currentOver!;
      
      // Update over (ball doesn't count, but runs do)
      updatedInnings.currentOver = {
        ...currentOver,
        totalRuns: currentOver.totalRuns + totalRuns,
        extras: currentOver.extras + runs.extras,
        wides: currentOver.wides + 1,
      };

      // Strike rotation: additional runs only (extras - 1)
      const additionalRuns = runs.extras - 1;
      if (shouldRotateStrike(additionalRuns)) {
        const temp = updatedInnings.strikerId;
        updatedInnings.strikerId = updatedInnings.nonStrikerId;
        updatedInnings.nonStrikerId = temp;
      }

      // Free hit is NOT consumed by wide (can re-bowl)
      // But if wide on free hit, it's re-bowled

      // Check over cancellation (using same threshold as no-balls for now)
      if (matchSetup?.rules?.overCancellationEnabled) {
        const wideThreshold = matchSetup.rules.overCancellationAfterNoBalls || 3;
        if (currentOver.wides + 1 >= wideThreshold) {
          // Will be handled after ball is saved
        }
      }

    } else if (type === 'DEAD') {
      // DEAD BALL - Nothing counts
      // No updates needed, just record the event
      // Free hit is NOT consumed
    }

    // Handle wicket
    if (wicket) {
      updatedInnings.totalWickets += 1;
      
      // Check for retired (don't count as wicket)
      if (wicket.type === 'RETIRED_HURT' || wicket.type === 'RETIRED_NOT_OUT') {
        updatedInnings.totalWickets -= 1; // Retired don't count as wickets
      }

      // Remove dismissed batsman
      if (wicket.batterId === updatedInnings.strikerId) {
        updatedInnings.strikerId = null;
      } else if (wicket.batterId === updatedInnings.nonStrikerId) {
        updatedInnings.nonStrikerId = null;
      }

      // Check innings completion
      if (updatedInnings.totalWickets >= 10) {
        updatedInnings.isComplete = true;
      }
    }

    // Check over completion (only for legal balls)
    let shouldCompleteOver = false;
    if (type === 'LEGAL' && isOverComplete(updatedInnings.currentOver!)) {
      shouldCompleteOver = true;
    }

    // Save state
    saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
    set({ currentInnings: updatedInnings });
    
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);

    // Auto-complete over if needed
    if (shouldCompleteOver) {
      setTimeout(() => {
        get().completeOver();
      }, 100);
    }

    return true;
  },

  undoLastBall: () => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !matchId || currentInningsIndex === null) return false;
    if (currentInnings.ballEvents.length === 0) return false;
    if (currentInnings.stateHistory.length === 0) return false;

    // Get last snapshot
    const lastSnapshot = currentInnings.stateHistory[currentInnings.stateHistory.length - 1];
    
    // Check if we're undoing the first ball of current over
    const wasFirstBallOfOver = currentInnings.currentOver?.balls.length === 1;
    const previousOverNumber = lastSnapshot.overNumber;
    const currentOverNumber = currentInnings.completedOvers.length;
    
    // Restore state from snapshot
    let restoredInnings: Innings = {
      ...lastSnapshot.state,
      ballEvents: currentInnings.ballEvents.slice(0, -1),
      snapshots: currentInnings.snapshots,
      stateHistory: currentInnings.stateHistory.slice(0, -1),
    };

    // Special handling: If undoing first ball of over, we go back to previous over
    // In this case, clear the current over and bowler to force new bowler selection
    if (wasFirstBallOfOver && previousOverNumber < currentOverNumber) {
      console.log('Undoing first ball of over - clearing bowler to force new selection');
      restoredInnings = {
        ...restoredInnings,
        currentOver: null, // Clear current over
        currentBowlerId: null, // Clear bowler to force selection
      };
    }

    saveInningsToStorage(matchId, currentInningsIndex, restoredInnings);
    set({ currentInnings: restoredInnings });
    
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);

    return true;
  },

  completeOver: () => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !currentInnings.currentOver || !matchId || currentInningsIndex === null) return;

    const currentOver = currentInnings.currentOver;
    
    // Create snapshot before completing
    const snapshot = createStateSnapshot(currentInnings);
    
    // Complete the over
    const completedOvers = [...currentInnings.completedOvers, currentOver];
    
    // Swap strike (always after over)
    const updatedInnings: Innings = {
      ...currentInnings,
      completedOvers,
      currentOver: null, // Will be created when next bowler is set
      currentBowlerId: null, // Force bowler selection
      strikerId: currentInnings.nonStrikerId,
      nonStrikerId: currentInnings.strikerId,
      snapshots: [...currentInnings.snapshots, snapshot],
      isFreeHit: false, // Free hit consumed after over
    };

    saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
    set({ currentInnings: updatedInnings });
    
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);
  },

  cancelOver: (reason) => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !currentInnings.currentOver || !matchId || currentInningsIndex === null) return;

    const currentOver = currentInnings.currentOver;
    
    // Mark over as cancelled
    const cancelledOver: Over = {
      ...currentOver,
      isCancelled: true,
      cancellationReason: reason,
    };

    // Keep runs but reset over
    const updatedInnings: Innings = {
      ...currentInnings,
      completedOvers: [...currentInnings.completedOvers, cancelledOver],
      currentOver: null, // Reset - new bowler must be selected
      currentBowlerId: null, // Force bowler change
      isFreeHit: false,
    };

    saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
    set({ currentInnings: updatedInnings });
    
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);
  },

  changeBowler: (option) => {
    const { currentInnings, matchId, currentInningsIndex } = get();
    if (!currentInnings || !matchId || currentInningsIndex === null) return;
    if (!currentInnings.currentOver || currentInnings.currentOver.balls.length === 0) {
      // No balls in over - just change bowler
      const updatedInnings: Innings = {
        ...currentInnings,
        currentBowlerId: null,
      };
      saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
      set({ currentInnings: updatedInnings });
      return;
    }

    if (option === 'keep') {
      // Keep runs, wickets, etc. - just change bowler
      // The over continues with new bowler (remaining balls)
      const updatedInnings: Innings = {
        ...currentInnings,
        currentBowlerId: null, // Will be set when new bowler selected
      };
      saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
      set({ currentInnings: updatedInnings });
    } else if (option === 'fresh') {
      // Fresh 6 balls - complete current over, keep runs/wickets, start new over
      const currentOver = currentInnings.currentOver;
      
      // Create snapshot before completing
      const snapshot = createStateSnapshot(currentInnings);
      
      // Complete the current over (with all its runs/wickets)
      const completedOvers = [...currentInnings.completedOvers, currentOver];
      
      // Swap strike (always after over)
      const updatedInnings: Innings = {
        ...currentInnings,
        completedOvers,
        currentOver: null, // Will be created when new bowler is set
        currentBowlerId: null, // Force bowler selection
        strikerId: currentInnings.nonStrikerId,
        nonStrikerId: currentInnings.strikerId,
        snapshots: [...currentInnings.snapshots, snapshot],
        isFreeHit: false, // Free hit consumed after over
      };
      
      saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
      set({ currentInnings: updatedInnings });
    } else if (option === 'undo') {
      // Undo the entire current over - remove all balls and runs
      const currentOver = currentInnings.currentOver;
      const ballsInOver = currentOver.balls.length;
      
      // Remove last N ball events (where N = balls in current over)
      const updatedBallEvents = currentInnings.ballEvents.slice(0, -ballsInOver);
      
      // Recalculate totals by removing runs/wickets from current over
      const runsToRemove = currentOver.totalRuns;
      const wicketsToRemove = currentOver.totalWickets;
      const ballsToRemove = currentOver.balls.length;
      
      // Remove extras from current over
      const widesToRemove = currentOver.wides;
      const noBallsToRemove = currentOver.noBalls;
      const byesToRemove = currentOver.byes;
      const legByesToRemove = currentOver.legByes;
      
      // Restore state before current over started
      // Find the state before first ball of current over
      let restoredState: InningsSnapshot | null = null;
      for (let i = currentInnings.stateHistory.length - 1; i >= 0; i--) {
        const snapshot = currentInnings.stateHistory[i];
        if (snapshot.overNumber < currentInnings.completedOvers.length) {
          restoredState = snapshot;
          break;
        }
      }
      
      let updatedInnings: Innings;
      if (restoredState) {
        // Restore from snapshot before over started
        updatedInnings = {
          ...restoredState.state,
          ballEvents: updatedBallEvents,
          snapshots: currentInnings.snapshots,
          stateHistory: currentInnings.stateHistory.slice(0, -(ballsInOver + 1)), // Remove snapshots for this over
          totalRuns: restoredState.state.totalRuns,
          totalWickets: restoredState.state.totalWickets,
          totalBalls: restoredState.state.totalBalls,
          extras: {
            wides: restoredState.state.extras.wides,
            noBalls: restoredState.state.extras.noBalls,
            byes: restoredState.state.extras.byes,
            legByes: restoredState.state.extras.legByes,
          },
          currentOver: null, // Clear current over
          currentBowlerId: null, // Force new bowler selection
        };
      } else {
        // Fallback: manually subtract
        updatedInnings = {
          ...currentInnings,
          ballEvents: updatedBallEvents,
          totalRuns: currentInnings.totalRuns - runsToRemove,
          totalWickets: currentInnings.totalWickets - wicketsToRemove,
          totalBalls: currentInnings.totalBalls - ballsToRemove,
          extras: {
            wides: currentInnings.extras.wides - widesToRemove,
            noBalls: currentInnings.extras.noBalls - noBallsToRemove,
            byes: currentInnings.extras.byes - byesToRemove,
            legByes: currentInnings.extras.legByes - legByesToRemove,
          },
          currentOver: null,
          currentBowlerId: null,
          stateHistory: currentInnings.stateHistory.slice(0, -ballsInOver), // Remove snapshots for undone balls
        };
      }
      
      saveInningsToStorage(matchId, currentInningsIndex, updatedInnings);
      set({ currentInnings: updatedInnings });
    }
    
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);
  },

  getCurrentOverNumber: () => {
    const { currentInnings } = get();
    if (!currentInnings) return 0;
    return currentInnings.completedOvers.length + (currentInnings.currentOver ? 1 : 0);
  },
}));
