/**
 * Live Scoring Screen - Professional Broadcast Control Panel
 * 
 * CreaseCast Professional Cricket Scoring System
 * Broadcast-grade accuracy, tournament-ready reliability
 */

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useAccessStore } from '../store/accessStore';
import { useMatchStore } from '../store/matchStore';
import { useScoringStore } from '../store/scoringStore';
import { useTeamTossStore } from '../store/teamTossStore';
import { useMatchSetupStore } from '../store/matchSetupStore';
import { isAccessExpired } from '../utils/accessStorage';
import { isOverComplete, isLegalBall } from '../utils/scoringRules';
import WicketSelectionModal from './WicketSelectionModal';
import PlayerSelectionModal from './PlayerSelectionModal';
import type { BallType } from '../types/ballEvent';
import '../App.css';

interface LiveScoringProps {
  matchId: string;
  onNavigate: (screen: 'home-dashboard') => void;
}

interface PendingBallEvent {
  type: BallType;
  runs: { bat: number; extras: number; overthrow: number };
  wicket?: any;
  isByes?: boolean;
  isLegByes?: boolean;
}

interface BallDisplay {
  symbol: string;
  color: string;
  isExtra: boolean;
  ballData: any;
}

// Color Constants (EXACT values from spec)
const COLORS = {
  BACKGROUND: '#121212',      // Deep charcoal
  CARD_BG: '#1E1E1E',         // Dark grey
  PRIMARY: '#2196F3',         // Royal blue
  SUCCESS: '#4CAF50',         // Soft green
  WARNING: '#F44336',         // Muted red
  TEXT_PRIMARY: '#FFFFFF',
  TEXT_SECONDARY: '#B0B0B0',
  BORDER: '#2D2D2D',
  ORANGE: '#FF9800',          // Wide/No-ball
  PURPLE: '#9C27B0',          // Six
  YELLOW: '#FFC107',          // Bye/Leg-bye
  BLUE_GREY: '#607D8B'        // Dead ball
};

// Ball Symbols
const BALL_SYMBOLS: Record<string, string> = {
  '0': '•',
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '6': '6',
  'W': 'W',
  'Wd': 'Wd',
  'Nb': 'Nb',
  'B': 'B',
  'Lb': 'Lb',
  'DB': 'DB'
};

// Ball Colors
const BALL_COLORS: Record<string, string> = {
  '0': '#666666',  // Grey - dot
  '1': '#4CAF50',  // Green - single
  '2': '#4CAF50',  // Green - double
  '3': '#4CAF50',  // Green - triple
  '4': '#2196F3',  // Blue - four
  '6': '#9C27B0',  // Purple - six
  'W': '#F44336',  // Red - wicket
  'Wd': '#FF9800', // Orange - wide
  'Nb': '#FF9800', // Orange - no ball
  'B': '#FFC107',  // Yellow - bye
  'Lb': '#FFC107', // Yellow - leg bye
  'DB': '#607D8B'  // Blue grey - dead
};

// Event Priorities
const EVENT_PRIORITIES: Record<string, number> = {
  'WICKET': 1,
  'SIX': 2,
  'FOUR': 2,
  'NO_BALL': 3,
  'WIDE': 3,
  'OVER_COMPLETE': 4,
  'RUN_SCORED': 5,
  'PLAYER_CHANGE': 5
};

export default function LiveScoring({ matchId, onNavigate }: LiveScoringProps) {
  // Stores
  const { accessState } = useAccessStore();
  const { loadMatches } = useMatchStore();
  const {
    currentInnings,
    currentInningsIndex,
    loadInnings,
    initializeInnings,
    setStriker,
    setNonStriker,
    setBowler,
    recordBall,
    undoLastBall,
    completeOver,
    changeBowler,
    getCurrentOverNumber,
  } = useScoringStore();
  const { data: teamTossData } = useTeamTossStore();
  const { setup: matchSetup, loadSetup } = useMatchSetupStore();

  // State
  const [readOnly, setReadOnly] = useState(false);
  const [isFrozen, setIsFrozen] = useState(false);
  const [pendingBallEvent, setPendingBallEvent] = useState<PendingBallEvent | null>(null);
  const [selectedAdditionalRuns, setSelectedAdditionalRuns] = useState<number | null>(null);
  const [undoLongPressTimer, setUndoLongPressTimer] = useState<number | null>(null);
  
  // Modals
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [showStrikerModal, setShowStrikerModal] = useState(false);
  const [showNonStrikerModal, setShowNonStrikerModal] = useState(false);
  const [showBowlerModal, setShowBowlerModal] = useState(false);
  const [showExtrasModal, setShowExtrasModal] = useState(false);
  const [showDeadBallModal, setShowDeadBallModal] = useState(false);
  const [showChangeBowlerModal, setShowChangeBowlerModal] = useState(false);
  const [showByesModal, setShowByesModal] = useState(false);
  const [showLegByesModal, setShowLegByesModal] = useState(false);
  const [showExtrasSelectionModal, setShowExtrasSelectionModal] = useState(false);
  const [showOverthrowModal, setShowOverthrowModal] = useState(false);
  const [pendingExtras, setPendingExtras] = useState<{ type: 'WIDE' | 'NO_BALL'; additionalRuns: number } | null>(null);
  
  // Broadcast queue
  const broadcastQueueRef = useRef<any[]>([]);

  // Entry conditions
  useEffect(() => {
    if (!matchId || !accessState) {
      onNavigate('home-dashboard');
      return;
    }

    const isExpired = isAccessExpired(accessState.expiryDateUTC);
    setReadOnly(isExpired);

    loadMatches();
    loadSetup(matchId);

    // Load team toss data if not already loaded
    const { loadTeamToss } = useTeamTossStore.getState();
    if (!teamTossData) {
      loadTeamToss(matchId);
    }

    const matchStore = useMatchStore.getState();
    const match = matchStore.matches.find(m => m.id === matchId);
    if (!match) {
      console.warn('Match not found:', matchId);
      onNavigate('home-dashboard');
      return;
    }

    if (match.matchStatus === 'LIVE') {
      const inningsIndex = match.currentInningsIndex ?? 0;
      const loaded = loadInnings(matchId, inningsIndex as 0 | 1);
      
      // If innings not loaded, wait for team toss data before initializing
      if (!loaded) {
        const checkTeamToss = () => {
          const currentTeamToss = useTeamTossStore.getState().data;
          if (currentTeamToss?.derived?.battingFirstTeamId && currentTeamToss?.derived?.bowlingFirstTeamId) {
            initializeInnings(matchId, currentTeamToss.derived.battingFirstTeamId, currentTeamToss.derived.bowlingFirstTeamId);
          } else {
            // Retry after a short delay
            setTimeout(checkTeamToss, 100);
          }
        };
        checkTeamToss();
      }
    } else {
      console.warn('Match status is not LIVE:', match.matchStatus);
      onNavigate('home-dashboard');
    }
  }, [matchId, accessState, loadInnings, initializeInnings, loadMatches, onNavigate, loadSetup]);

  // First-time entry handshake
  useEffect(() => {
    if (!currentInnings || isFrozen) return;
    if (!currentInnings.strikerId) {
      setShowStrikerModal(true);
    } else if (!currentInnings.nonStrikerId) {
      setShowNonStrikerModal(true);
    } else if (!currentInnings.currentBowlerId) {
      setShowBowlerModal(true);
    }
  }, [currentInnings, isFrozen]);

  // Auto-complete over
  useEffect(() => {
    if (!currentInnings?.currentOver || isFrozen || !!pendingBallEvent) return;
    if (isOverComplete(currentInnings.currentOver)) {
      completeOver();
      setTimeout(() => setShowBowlerModal(true), 100);
    }
  }, [currentInnings?.currentOver?.balls.length, currentInnings, completeOver, isFrozen, pendingBallEvent]);

  // Check if bowler is missing after undo (when over is cleared)
  useEffect(() => {
    if (!currentInnings || isFrozen) return;
    if (!currentInnings.currentBowlerId && currentInnings.currentOver === null && 
        currentInnings.completedOvers.length > 0) {
      // Over was cleared (likely from undo) - need new bowler
      console.log('Bowler missing after undo - prompting for new bowler');
      setTimeout(() => setShowBowlerModal(true), 100);
    }
  }, [currentInnings?.currentBowlerId, currentInnings?.currentOver, currentInnings?.completedOvers.length, isFrozen]);

  // Broadcast event system
  const broadcastEvent = useCallback((eventType: string, data: any) => {
    const event = {
      id: Date.now(),
      type: eventType,
      timestamp: new Date().toISOString(),
      data: {
        ...data,
        matchId,
      },
      priority: EVENT_PRIORITIES[eventType] || 5,
    };
    
    broadcastQueueRef.current.push(event);
    console.log('📡 Broadcast Event:', eventType, data);
    
    // In production, send to overlay systems
    // if (isNetworkAvailable()) {
    //   sendToOverlaySystems(event);
    // }
  }, [matchId]);

  // Helper functions
  const getPlayerName = useCallback((playerId: string | null): string => {
    if (!playerId || !teamTossData) return '—';
    const allPlayers = [...teamTossData.teams.teamA.squad, ...teamTossData.teams.teamB.squad];
    const player = allPlayers.find(p => p.id === playerId);
    return player?.name || '—';
  }, [teamTossData]);

  const getBatterStats = useCallback((playerId: string | null): { runs: number; balls: number; fours: number; sixes: number; strikeRate: string } => {
    if (!playerId || !currentInnings) return { runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: '0.00' };
    
    let runs = 0, balls = 0, fours = 0, sixes = 0;
    
    currentInnings.ballEvents.forEach(event => {
      if (event.strikerBefore === playerId) {
        if (isLegalBall(event.type) || event.type === 'NO_BALL') {
          balls++;
        }
        runs += event.runs.bat;
        if (event.runs.bat === 4) fours++;
        if (event.runs.bat === 6) sixes++;
      }
    });
    
    const strikeRate = balls > 0 ? ((runs / balls) * 100).toFixed(2) : '0.00';
    
    return { runs, balls, fours, sixes, strikeRate };
  }, [currentInnings]);

  const getBowlerStats = useCallback((playerId: string | null): { overs: number; balls: number; runs: number; wickets: number; economy: string; maidens: number } => {
    if (!playerId || !currentInnings) return { overs: 0, balls: 0, runs: 0, wickets: 0, economy: '0.00', maidens: 0 };
    
    let runs = 0, wickets = 0, ballsBowled = 0, maidens = 0;
    const oversBowled = new Set<number>();
    
    currentInnings.completedOvers.forEach(over => {
      if (over.bowlerId === playerId) {
        oversBowled.add(over.overNumber);
        runs += over.totalRuns;
        wickets += over.totalWickets;
        ballsBowled += over.balls.length;
        if (over.totalRuns === 0) maidens++;
      }
    });
    
    if (currentInnings.currentOver?.bowlerId === playerId) {
      runs += currentInnings.currentOver.totalRuns;
      wickets += currentInnings.currentOver.totalWickets;
      ballsBowled += currentInnings.currentOver.balls.length;
      if (currentInnings.currentOver.balls.length > 0) {
        oversBowled.add(getCurrentOverNumber());
      }
    }
    
    const totalOvers = oversBowled.size + (ballsBowled % 6) / 6;
    const economy = totalOvers > 0 ? (runs / totalOvers).toFixed(2) : '0.00';
    
    return { 
      overs: oversBowled.size, 
      balls: ballsBowled % 6, 
      runs, 
      wickets, 
      economy,
      maidens
    };
  }, [currentInnings, getCurrentOverNumber]);

  const getDismissedBatsmen = useCallback((): string[] => {
    if (!currentInnings) return [];
    return currentInnings.ballEvents
      .filter(event => event.wicket !== null)
      .map(event => event.wicket!.batterId);
  }, [currentInnings]);

  const renderCurrentOver = useCallback((): BallDisplay[] => {
    if (!currentInnings?.currentOver) return [];
    const balls: BallDisplay[] = [];
    
    // Legal balls
    currentInnings.currentOver.balls.forEach(ball => {
      let symbol = '•';
      let color = BALL_COLORS['0'];
      
      if (ball.wicket) {
        symbol = BALL_SYMBOLS['W'];
        color = BALL_COLORS['W'];
      } else if (ball.runs.bat === 4) {
        symbol = BALL_SYMBOLS['4'];
        color = BALL_COLORS['4'];
      } else if (ball.runs.bat === 6) {
        symbol = BALL_SYMBOLS['6'];
        color = BALL_COLORS['6'];
      } else {
        symbol = BALL_SYMBOLS[ball.runs.bat.toString()] || ball.runs.bat.toString();
        color = BALL_COLORS[ball.runs.bat.toString()] || BALL_COLORS['0'];
      }
      
      balls.push({
        symbol,
        color,
        isExtra: false,
        ballData: ball,
      });
    });
    
    // Extras (wides and no-balls)
    const currentOverStart = currentInnings.completedOvers.length;
    currentInnings.ballEvents.forEach(event => {
      const eventOver = Math.floor(event.overBefore);
      if (eventOver === currentOverStart) {
        if (event.type === 'WIDE') {
          balls.push({
            symbol: BALL_SYMBOLS['Wd'],
            color: BALL_COLORS['Wd'],
            isExtra: true,
            ballData: event,
          });
        } else if (event.type === 'NO_BALL') {
          balls.push({
            symbol: BALL_SYMBOLS['Nb'],
            color: BALL_COLORS['Nb'],
            isExtra: true,
            ballData: event,
          });
        }
      }
    });
    
    return balls;
  }, [currentInnings]);

  // Calculate metrics
  const metrics = useMemo(() => {
    if (!currentInnings) return null;
    
    const overs = Math.floor(currentInnings.totalBalls / 6);
    const balls = currentInnings.totalBalls % 6;
    const runRate = currentInnings.totalBalls > 0 
      ? (currentInnings.totalRuns / (currentInnings.totalBalls / 6)).toFixed(2)
      : '0.00';
    
    const powerplayOvers = matchSetup?.format?.powerplayOvers || 0;
    const isPowerPlay = currentInnings.totalBalls < (powerplayOvers * 6);
    const powerPlayStatus = isPowerPlay 
      ? `PP ${powerplayOvers - Math.floor(currentInnings.totalBalls / 6)}`
      : null;
    
    return {
      score: `${currentInnings.totalRuns}/${currentInnings.totalWickets}`,
      overs: `${overs}.${balls}`,
      runRate,
      powerPlayStatus,
    };
  }, [currentInnings, matchSetup]);

  // Validation - All players must be selected and cannot be same
  const hasAllPlayers = currentInnings?.strikerId && 
                        currentInnings?.nonStrikerId && 
                        currentInnings?.currentBowlerId;
  const playersAreDifferent = currentInnings?.strikerId !== currentInnings?.nonStrikerId;
  // canShowScoring is for UI visibility (buttons should always show, just disabled when players missing)
  const canShowScoring = !readOnly; // Always show buttons, regardless of player selection

  if (!currentInnings) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        background: COLORS.BACKGROUND,
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center' 
      }}>
        <div style={{ textAlign: 'center', color: COLORS.TEXT_SECONDARY }}>
          <p>Loading live scoring...</p>
        </div>
      </div>
    );
  }

  // Match info
  const matchStore = useMatchStore.getState();
  const matchName = matchSetup?.meta?.matchName || 'Match';
  const battingTeamId = currentInnings.battingTeamId;
  const battingTeamName = teamTossData?.teams.teamA.id === battingTeamId 
    ? teamTossData.teams.teamA.name 
    : teamTossData?.teams.teamB.name || 'Batting Team';
  const inningsNumber = (matchStore.matches.find(m => m.id === matchId)?.currentInningsIndex ?? 0) + 1 as 1 | 2;

  // Stats
  const strikerStats = getBatterStats(currentInnings.strikerId);
  const nonStrikerStats = getBatterStats(currentInnings.nonStrikerId);
  const bowlerStats = getBowlerStats(currentInnings.currentBowlerId);
  const dismissedBatsmen = getDismissedBatsmen();
  const currentOver = currentInnings.currentOver;
  const legalBallsInOver = currentOver?.balls.length || 0;
  const overNumber = getCurrentOverNumber();
  const overBalls = renderCurrentOver();

  // Handlers
  const handleRunButton = (runs: number) => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setPendingBallEvent({
      type: 'LEGAL',
      runs: { bat: runs, extras: 0, overthrow: 0 },
    });
  };

  const handleWicket = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setShowWicketModal(true);
  };

  const handleDeadBall = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent || !matchSetup?.rules?.deadBallAllowed) return;
    setShowDeadBallModal(true);
  };

  const handleExtras = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setShowExtrasSelectionModal(true);
  };

  const handleByes = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setShowExtrasSelectionModal(false);
    setShowByesModal(true);
  };

  const handleLegByes = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setShowExtrasSelectionModal(false);
    setShowLegByesModal(true);
  };

  const handleExtrasWide = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setShowExtrasSelectionModal(false);
    setPendingExtras({ type: 'WIDE', additionalRuns: 0 });
    setSelectedAdditionalRuns(null);
    setShowExtrasModal(true);
  };

  const handleExtrasNoBall = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!hasAllPlayers) {
      alert('Please select Striker, Non-Striker, and Bowler before scoring.');
      return;
    }
    if (!playersAreDifferent) {
      alert('Striker and Non-Striker cannot be the same player.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    setShowExtrasSelectionModal(false);
    setPendingExtras({ type: 'NO_BALL', additionalRuns: 0 });
    setSelectedAdditionalRuns(null);
    setShowExtrasModal(true);
  };

  const handleConfirmByes = (runs: number) => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    // Byes: LEGAL ball, bat = 0, extras = runs, isLegByes = false
    setPendingBallEvent({
      type: 'LEGAL',
      runs: { bat: 0, extras: runs, overthrow: 0 },
      isByes: true,
    });
    setShowByesModal(false);
  };

  const handleConfirmLegByes = (runs: number) => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    // Leg Byes: LEGAL ball, bat = 0, extras = runs, isLegByes = true
    setPendingBallEvent({
      type: 'LEGAL',
      runs: { bat: 0, extras: runs, overthrow: 0 },
      isLegByes: true,
    });
    setShowLegByesModal(false);
  };

  const handleOverthrow = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!pendingBallEvent) {
      alert('Please select a ball event first before adding overthrow runs.');
      return;
    }
    setShowOverthrowModal(true);
  };

  const handleConfirmOverthrow = (runs: number) => {
    if (!pendingBallEvent) return;
    setPendingBallEvent({
      ...pendingBallEvent,
      runs: {
        ...pendingBallEvent.runs,
        overthrow: runs,
      },
    });
    setShowOverthrowModal(false);
  };

  const handleConfirmExtras = (additionalRuns: number, batRuns: number = 0) => {
    if (!pendingExtras) return;
    setPendingBallEvent({
      type: pendingExtras.type,
      runs: {
        bat: batRuns,
        extras: 1 + additionalRuns,
        overthrow: 0,
      },
    });
    setShowExtrasModal(false);
    setPendingExtras(null);
    setSelectedAdditionalRuns(null);
  };

  const handleConfirmWicket = (wicket: any) => {
    const batRuns = wicket.runsCompleted || 0;
    const overthrowRuns = wicket.overthrowRuns || 0;
    // If run out without ball bowled, use DEAD ball type (no ball count)
    const ballType = (wicket.type === 'RUN_OUT' && wicket.withoutBallBowled) ? 'DEAD' : 'LEGAL';
    setPendingBallEvent({
      type: ballType,
      runs: { bat: batRuns, extras: 0, overthrow: overthrowRuns },
      wicket: wicket,
    });
    setShowWicketModal(false);
  };

  const handleConfirmDeadBall = () => {
    setPendingBallEvent({
      type: 'DEAD',
      runs: { bat: 0, extras: 0, overthrow: 0 },
    });
    setShowDeadBallModal(false);
  };

  const handleConfirmBall = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!pendingBallEvent || !currentInnings) {
      console.error('Cannot confirm ball: Missing pending event or innings');
      return;
    }
    
    // Pre-validation before calling recordBall
    if (!currentInnings.strikerId || !currentInnings.nonStrikerId || !currentInnings.currentBowlerId) {
      alert('Cannot record ball: Please ensure Striker, Non-Striker, and Bowler are all selected.');
      return;
    }

    if (!currentInnings.currentOver) {
      console.warn('No current over - this should be auto-created. Attempting to record anyway...');
    }
    
    const wicketInfo = pendingBallEvent.wicket;
    console.log('🎯 Recording ball:', {
      type: pendingBallEvent.type,
      runs: pendingBallEvent.runs,
      wicket: !!wicketInfo,
      striker: currentInnings.strikerId,
      bowler: currentInnings.currentBowlerId,
      hasOver: !!currentInnings.currentOver,
    });
    
    const success = recordBall(
      pendingBallEvent.type,
      pendingBallEvent.runs,
      pendingBallEvent.wicket,
      pendingBallEvent.isLegByes || false
    );

    if (!success) {
      const errorMsg = 'Failed to record ball. Check browser console (F12) for details.\n\nCommon issues:\n- Missing players (striker/non-striker/bowler)\n- No current over\n- Free hit restrictions';
      alert(errorMsg);
      console.error('❌ Ball recording failed. Current state:', {
        strikerId: currentInnings.strikerId,
        nonStrikerId: currentInnings.nonStrikerId,
        currentBowlerId: currentInnings.currentBowlerId,
        hasCurrentOver: !!currentInnings.currentOver,
        isFreeHit: currentInnings.isFreeHit,
        pendingEvent: pendingBallEvent,
      });
      return;
    }
    
    // Ensure match is marked as last active (already done in recordBall, but ensure it's saved)
    const { setLastActiveMatch } = useMatchStore.getState();
    setLastActiveMatch(matchId);

    // Broadcast events
    if (pendingBallEvent.runs.bat === 4) {
      broadcastEvent('FOUR', { runs: 4, striker: getPlayerName(currentInnings.strikerId) });
    } else if (pendingBallEvent.runs.bat === 6) {
      broadcastEvent('SIX', { runs: 6, striker: getPlayerName(currentInnings.strikerId) });
    }
    
    if (pendingBallEvent.type === 'WIDE') {
      broadcastEvent('WIDE', { runs: pendingBallEvent.runs.extras });
    } else if (pendingBallEvent.type === 'NO_BALL') {
      broadcastEvent('NO_BALL', { runs: pendingBallEvent.runs.extras, freeHitAwarded: true });
    }
    
    if (wicketInfo) {
      broadcastEvent('WICKET', {
        player: getPlayerName(wicketInfo.batterId),
        type: wicketInfo.type,
        teamTotal: currentInnings.totalRuns + pendingBallEvent.runs.bat + pendingBallEvent.runs.extras + pendingBallEvent.runs.overthrow,
        wickets: currentInnings.totalWickets + 1,
      });
    }

    setPendingBallEvent(null);

    // Handle wicket - select new batter
    if (wicketInfo) {
      setTimeout(() => {
        const store = useScoringStore.getState();
        const updatedInnings = store.currentInnings;
        if (updatedInnings) {
          const wicketBatterId = wicketInfo.batterId;
          if (wicketBatterId === updatedInnings.strikerId) {
            setShowStrikerModal(true);
          } else if (wicketBatterId === updatedInnings.nonStrikerId) {
            setShowNonStrikerModal(true);
          }
        }
      }, 100);
    }
  };

  const handleUndoPress = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (readOnly) return;
    if (pendingBallEvent) {
      setPendingBallEvent(null);
      return;
    }
    const timer = window.setTimeout(() => {
      undoLastBall();
      broadcastEvent('ACTION_UNDONE', {});
      setUndoLongPressTimer(null);
    }, 1000);
    setUndoLongPressTimer(timer);
  };

  const handleUndoRelease = () => {
    if (undoLongPressTimer) {
      clearTimeout(undoLongPressTimer);
      setUndoLongPressTimer(null);
    }
  };

  const handleStrikerCardClick = () => {
    if (readOnly || isFrozen || !!pendingBallEvent) return;
    if (!currentInnings.strikerId) {
      setShowStrikerModal(true);
    }
  };

  const handleNonStrikerCardClick = () => {
    if (readOnly || isFrozen || !!pendingBallEvent) return;
    if (!currentInnings.nonStrikerId) {
      setShowNonStrikerModal(true);
    }
  };

  const handleBowlerCardClick = () => {
    if (readOnly || isFrozen || !!pendingBallEvent) return;
    if (!currentInnings.currentBowlerId) {
      setShowBowlerModal(true);
    }
  };

  const handleManualStrikeSwitch = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!currentInnings.strikerId || !currentInnings.nonStrikerId) {
      alert('Please select both Striker and Non-Striker before swapping strike.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    const temp = currentInnings.strikerId;
    setStriker(currentInnings.nonStrikerId);
    setNonStriker(temp);
  };

  const handleChangeBowler = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (!currentInnings?.currentBowlerId) {
      alert('Please select a bowler first.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    // Show modal to choose: keep runs or undo over
    // If there's a current over with balls, show the modal with options
    // Otherwise, just change bowler directly
    if (currentOver && currentOver.balls.length > 0) {
      setShowChangeBowlerModal(true);
    } else {
      // No over or empty over - just change bowler
      changeBowler('keep');
      setTimeout(() => setShowBowlerModal(true), 100);
    }
  };

  const handleChangeBowlerKeep = () => {
    changeBowler('keep'); // Continue with remaining balls
    setShowChangeBowlerModal(false);
    setTimeout(() => setShowBowlerModal(true), 100);
  };

  const handleChangeBowlerFresh = () => {
    changeBowler('fresh'); // Fresh 6 balls, keep runs/wickets
    setShowChangeBowlerModal(false);
    setTimeout(() => setShowBowlerModal(true), 100);
  };

  const handleChangeBowlerUndo = () => {
    if (!confirm('Undo entire current over? This will remove all runs, wickets, and balls from this over.')) {
      return;
    }
    changeBowler('undo'); // Undo the over
    setShowChangeBowlerModal(false);
    setTimeout(() => setShowBowlerModal(true), 100);
  };

  const handleFreeze = () => {
    const newFrozenState = !isFrozen;
    console.log('🔄 Freeze toggle:', { from: isFrozen, to: newFrozenState });
    setIsFrozen(newFrozenState);
  };

  const handleEndInnings = () => {
    if (isFrozen) {
      alert('Scoring is frozen. Please unfreeze to continue scoring.');
      return;
    }
    if (readOnly || !!pendingBallEvent) return;
    if (!confirm('End this innings? This will lock scoring for this innings.')) return;
    
    const matchStore = useMatchStore.getState();
    const match = matchStore.matches.find(m => m.id === matchId);
    if (!match || !currentInnings || !teamTossData) return;
    
    // Mark current innings as complete
    const updatedInnings = {
      ...currentInnings,
      isComplete: true,
    };
    
    // Save completed innings
    const inningsIdx = currentInningsIndex ?? match.currentInningsIndex ?? 0;
    const storageKey = `creasecast_innings_${matchId}_${inningsIdx}`;
    localStorage.setItem(storageKey, JSON.stringify(updatedInnings));
    
    broadcastEvent('INNINGS_COMPLETE', {
      innings: inningsNumber,
      totalRuns: currentInnings.totalRuns,
      totalWickets: currentInnings.totalWickets,
    });
    
    // If first innings (index 0), automatically start second innings
    if (inningsIdx === 0) {
      // Swap teams for second innings
      const battingFirstTeamId = teamTossData.derived.battingFirstTeamId;
      const bowlingFirstTeamId = teamTossData.derived.bowlingFirstTeamId;
      
      if (battingFirstTeamId && bowlingFirstTeamId) {
        // Second innings: previous bowling team bats, previous batting team bowls
        const secondInningsBattingTeamId = bowlingFirstTeamId;
        const secondInningsBowlingTeamId = battingFirstTeamId;
        
        // Initialize second innings
        initializeInnings(matchId, secondInningsBattingTeamId, secondInningsBowlingTeamId);
        
        // Update match to point to second innings
        const allMatches = JSON.parse(localStorage.getItem('creasecast_matches') || '[]');
        const updatedMatches = allMatches.map((m: any) => {
          if (m.id === matchId) {
            return {
              ...m,
              currentInningsIndex: 1,
              lastModifiedUTC: new Date().toISOString(),
            };
          }
          return m;
        });
        localStorage.setItem('creasecast_matches', JSON.stringify(updatedMatches));
        
        // Reload matches and innings
        loadMatches();
        loadInnings(matchId, 1);
        
        // Show player selection modals for second innings
        setTimeout(() => {
          setShowStrikerModal(true);
        }, 100);
      }
    } else {
      // Second innings ended - match is complete
      alert('Both innings completed! Match is finished.');
    }
  };

  const undoAllowed = matchSetup?.safety?.undoAllowed !== false;

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: COLORS.BACKGROUND,
      display: 'flex', 
      flexDirection: 'column',
      color: COLORS.TEXT_PRIMARY,
    }}>
      {/* TOP INFO BAR (Fixed) */}
      <div style={{
        padding: '12px 16px',
        background: COLORS.CARD_BG,
        borderBottom: `1px solid ${COLORS.BORDER}`,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '2px', color: COLORS.TEXT_PRIMARY }}>
              {matchName}
            </div>
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY }}>
              {battingTeamName} • {inningsNumber === 1 ? '1st' : '2nd'} Innings
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '2px', color: COLORS.TEXT_PRIMARY }}>
              {metrics?.score || '0/0'}
            </div>
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY }}>
              Over {metrics?.overs || '0.0'} • RR {metrics?.runRate || '0.00'}
              {metrics?.powerPlayStatus && (
                <span style={{ marginLeft: '8px', color: COLORS.PRIMARY, fontWeight: 600 }}>
                  {metrics.powerPlayStatus}
                </span>
              )}
            </div>
          </div>
          {readOnly && (
            <div style={{
              padding: '4px 8px',
              background: 'rgba(244, 67, 54, 0.1)',
              border: `1px solid ${COLORS.WARNING}`,
              borderRadius: '4px',
              color: COLORS.WARNING,
              fontSize: '11px',
              fontWeight: 600,
            }}>
              Read-only
            </div>
          )}
        </div>
      </div>

      {/* PLAYER CARDS SECTION (Scrollable) */}
      <div style={{ 
        padding: '12px 16px', 
        display: 'grid', 
        gridTemplateColumns: '1fr 1fr', 
        gap: '12px',
        overflowY: 'auto',
        flex: '1 1 auto',
      }}>
        {/* Striker Card (Highlighted) */}
        <div 
          onClick={handleStrikerCardClick}
          style={{
            padding: '12px',
            background: COLORS.CARD_BG,
            border: `2px solid ${COLORS.PRIMARY}`,
            borderRadius: '8px',
            cursor: !currentInnings.strikerId && !readOnly && !isFrozen && !pendingBallEvent ? 'pointer' : 'default',
            opacity: !currentInnings.strikerId && !readOnly && !isFrozen && !pendingBallEvent ? 0.8 : 1,
            transition: 'opacity 0.2s',
          }}
          onMouseEnter={(e) => {
            if (!currentInnings.strikerId && !readOnly && !isFrozen && !pendingBallEvent) {
              e.currentTarget.style.opacity = '1';
            }
          }}
          onMouseLeave={(e) => {
            if (!currentInnings.strikerId && !readOnly && !isFrozen && !pendingBallEvent) {
              e.currentTarget.style.opacity = '0.8';
            }
          }}
        >
          <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginBottom: '4px' }}>Striker</div>
          <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px', color: COLORS.TEXT_PRIMARY }}>
            {getPlayerName(currentInnings.strikerId)}
            {currentInnings.strikerId && <span style={{ marginLeft: '6px', color: COLORS.PRIMARY }}>★</span>}
            {!currentInnings.strikerId && !readOnly && !isFrozen && !pendingBallEvent && (
              <span style={{ marginLeft: '6px', color: COLORS.TEXT_SECONDARY, fontSize: '11px' }}>Click to select</span>
            )}
          </div>
          {currentInnings.strikerId ? (
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY }}>
              {strikerStats.runs} ({strikerStats.balls}) • SR {strikerStats.strikeRate}
              {(strikerStats.fours > 0 || strikerStats.sixes > 0) && (
                <div style={{ fontSize: '10px', marginTop: '4px' }}>
                  {strikerStats.fours > 0 && `4×${strikerStats.fours} `}
                  {strikerStats.sixes > 0 && `6×${strikerStats.sixes}`}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, fontStyle: 'italic' }}>
              Not selected
            </div>
          )}
        </div>

        {/* Non-Striker Card */}
        <div 
          onClick={handleNonStrikerCardClick}
          style={{
            padding: '12px',
            background: COLORS.CARD_BG,
            border: `1px solid ${COLORS.BORDER}`,
            borderRadius: '8px',
            cursor: !currentInnings.nonStrikerId && !readOnly && !isFrozen && !pendingBallEvent ? 'pointer' : 'default',
            opacity: !currentInnings.nonStrikerId && !readOnly && !isFrozen && !pendingBallEvent ? 0.8 : 1,
            transition: 'opacity 0.2s',
          }}
          onMouseEnter={(e) => {
            if (!currentInnings.nonStrikerId && !readOnly && !isFrozen && !pendingBallEvent) {
              e.currentTarget.style.opacity = '1';
            }
          }}
          onMouseLeave={(e) => {
            if (!currentInnings.nonStrikerId && !readOnly && !isFrozen && !pendingBallEvent) {
              e.currentTarget.style.opacity = '0.8';
            }
          }}
        >
          <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginBottom: '4px' }}>Non-Striker</div>
          <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px', color: COLORS.TEXT_PRIMARY }}>
            {getPlayerName(currentInnings.nonStrikerId)}
            {!currentInnings.nonStrikerId && !readOnly && !isFrozen && !pendingBallEvent && (
              <span style={{ marginLeft: '6px', color: COLORS.TEXT_SECONDARY, fontSize: '11px' }}>Click to select</span>
            )}
          </div>
          {currentInnings.nonStrikerId ? (
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY }}>
              {nonStrikerStats.runs} ({nonStrikerStats.balls}) • SR {nonStrikerStats.strikeRate}
              {(nonStrikerStats.fours > 0 || nonStrikerStats.sixes > 0) && (
                <div style={{ fontSize: '10px', marginTop: '4px' }}>
                  {nonStrikerStats.fours > 0 && `4×${nonStrikerStats.fours} `}
                  {nonStrikerStats.sixes > 0 && `6×${nonStrikerStats.sixes}`}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, fontStyle: 'italic' }}>
              Not selected
            </div>
          )}
        </div>

        {/* Swap Strike Button - Near Batsman Cards */}
        {!pendingBallEvent && canShowScoring && (
          <div style={{ gridColumn: '1 / -1' }}>
            <button
              onClick={handleManualStrikeSwitch}
              disabled={readOnly || !!pendingBallEvent || isFrozen}
              style={{
                width: '100%',
                fontSize: '13px',
                padding: '10px',
                background: COLORS.CARD_BG,
                border: `1px solid ${COLORS.BORDER}`,
                borderRadius: '6px',
                color: COLORS.TEXT_SECONDARY,
                cursor: (readOnly || !!pendingBallEvent || isFrozen) ? 'not-allowed' : 'pointer',
                opacity: (readOnly || !!pendingBallEvent || isFrozen) ? 0.5 : 1,
              }}
            >
              ⇄ Swap Strike
            </button>
          </div>
        )}

        {/* Bowler Card */}
        <div 
          onClick={handleBowlerCardClick}
          style={{
            padding: '12px',
            background: COLORS.CARD_BG,
            border: `1px solid ${COLORS.BORDER}`,
            borderRadius: '8px',
            gridColumn: '1 / -1',
            cursor: !currentInnings.currentBowlerId && !readOnly && !isFrozen && !pendingBallEvent ? 'pointer' : 'default',
            opacity: !currentInnings.currentBowlerId && !readOnly && !isFrozen && !pendingBallEvent ? 0.8 : 1,
            transition: 'opacity 0.2s',
          }}
          onMouseEnter={(e) => {
            if (!currentInnings.currentBowlerId && !readOnly && !isFrozen && !pendingBallEvent) {
              e.currentTarget.style.opacity = '1';
            }
          }}
          onMouseLeave={(e) => {
            if (!currentInnings.currentBowlerId && !readOnly && !isFrozen && !pendingBallEvent) {
              e.currentTarget.style.opacity = '0.8';
            }
          }}
        >
          <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginBottom: '4px' }}>Bowler</div>
          <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px', color: COLORS.TEXT_PRIMARY }}>
            {getPlayerName(currentInnings.currentBowlerId)}
            {!currentInnings.currentBowlerId && !readOnly && !isFrozen && !pendingBallEvent && (
              <span style={{ marginLeft: '6px', color: COLORS.TEXT_SECONDARY, fontSize: '11px' }}>Click to select</span>
            )}
          </div>
          {currentInnings.currentBowlerId ? (
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY }}>
              {bowlerStats.overs}.{bowlerStats.balls} – {bowlerStats.runs} – {bowlerStats.wickets} • ER {bowlerStats.economy}
              {bowlerStats.maidens > 0 && (
                <span style={{ marginLeft: '8px', fontSize: '10px' }}>
                  M: {bowlerStats.maidens}
                </span>
              )}
            </div>
          ) : (
            <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, fontStyle: 'italic' }}>
              Not selected
            </div>
          )}
        </div>

        {/* Change Bowler Button - Near Bowler Card */}
        {!pendingBallEvent && canShowScoring && (
          <div style={{ gridColumn: '1 / -1' }}>
            <button
              onClick={handleChangeBowler}
              disabled={readOnly || !!pendingBallEvent || isFrozen}
              style={{
                width: '100%',
                fontSize: '13px',
                padding: '10px',
                background: COLORS.CARD_BG,
                border: `2px solid ${COLORS.PRIMARY}`,
                borderRadius: '6px',
                color: COLORS.TEXT_PRIMARY,
                fontWeight: 600,
                cursor: (readOnly || !!pendingBallEvent || isFrozen) ? 'not-allowed' : 'pointer',
                opacity: (readOnly || !!pendingBallEvent || isFrozen) ? 0.5 : 1,
              }}
            >
              Change Bowler
            </button>
          </div>
        )}
      </div>

      {/* CURRENT OVER DISPLAY */}
      {canShowScoring && (
        <div style={{ padding: '0 16px 12px 16px' }}>
          <div style={{
            padding: '10px 12px',
            background: COLORS.CARD_BG,
            border: `1px solid ${COLORS.BORDER}`,
            borderRadius: '6px',
            display: 'flex',
            gap: '8px',
            alignItems: 'center',
            flexWrap: 'wrap',
          }}>
            <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginRight: '8px' }}>Over {overNumber}:</div>
            {overBalls.length === 0 ? (
              <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, fontStyle: 'italic' }}>No balls yet</div>
            ) : (
              overBalls.map((ball, idx) => (
                <div
                  key={idx}
                  style={{
                    minWidth: '28px',
                    height: '28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: COLORS.CARD_BG,
                    border: `1px solid ${ball.color}`,
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: ball.color,
                  }}
                  title={ball.isExtra ? 'Extra' : 'Legal Ball'}
                >
                  {ball.symbol}
                </div>
              ))
            )}
            {currentOver && currentOver.extras > 0 && (
              <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginLeft: '8px' }}>
                ({currentOver.extras} extras)
              </div>
            )}
            {legalBallsInOver < 6 && (
              <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginLeft: 'auto' }}>
                {6 - legalBallsInOver} to go
              </div>
            )}
          </div>
        </div>
      )}

      {/* Player Selection Warning */}
      {!hasAllPlayers && (
        <div style={{ 
          padding: '16px', 
          background: 'rgba(255, 152, 0, 0.1)',
          border: `1px solid ${COLORS.ORANGE}`,
          margin: '0 16px 16px 16px',
          borderRadius: '8px',
        }}>
          <div style={{ fontSize: '14px', fontWeight: 600, color: COLORS.ORANGE, marginBottom: '8px' }}>
            ⚠️ Select Players Before Scoring
          </div>
          <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, whiteSpace: 'pre-line' }}>
            {!currentInnings?.strikerId && '• Select Striker\n'}
            {!currentInnings?.nonStrikerId && '• Select Non-Striker\n'}
            {!currentInnings?.currentBowlerId && '• Select Bowler\n'}
            {!playersAreDifferent && currentInnings?.strikerId && currentInnings?.nonStrikerId && 
              '• Striker and Non-Striker cannot be the same player'}
          </div>
        </div>
      )}

      {/* SCORING BUTTONS GRID (Fixed) */}
      {canShowScoring && (
        <div style={{ padding: '0 16px 16px 16px' }}>
          {/* Primary Run Buttons */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '10px',
            marginBottom: '12px',
          }}>
            {[0, 1, 2, 3, 4, 6].map(runs => (
              <button
                key={runs}
                onClick={() => handleRunButton(runs)}
                disabled={!!pendingBallEvent}
                style={{
                  fontSize: '24px',
                  fontWeight: 700,
                  padding: '20px',
                  minHeight: '70px',
                  background: pendingBallEvent?.type === 'LEGAL' && pendingBallEvent.runs.bat === runs
                    ? COLORS.PRIMARY
                    : COLORS.CARD_BG,
                  border: `2px solid ${pendingBallEvent?.type === 'LEGAL' && pendingBallEvent.runs.bat === runs ? COLORS.PRIMARY : COLORS.BORDER}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: (pendingBallEvent || isFrozen) ? 'not-allowed' : 'pointer',
                  opacity: (pendingBallEvent || isFrozen) ? 0.5 : 1,
                  transition: 'all 0.2s',
                }}
                onMouseDown={(e) => {
                  if (!pendingBallEvent) {
                    e.currentTarget.style.transform = 'scale(0.95)';
                  }
                }}
                onMouseUp={(e) => {
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                {runs}
              </button>
            ))}
          </div>

          {/* Extras Button */}
          <div style={{ marginBottom: '12px' }}>
            <button
              onClick={handleExtras}
              disabled={!!pendingBallEvent}
              style={{
                width: '100%',
                fontSize: '16px',
                fontWeight: 600,
                padding: '14px',
                background: COLORS.CARD_BG,
                border: `2px solid ${COLORS.ORANGE}`,
                borderRadius: '8px',
                color: COLORS.TEXT_PRIMARY,
                cursor: (pendingBallEvent || isFrozen) ? 'not-allowed' : 'pointer',
                opacity: (pendingBallEvent || isFrozen) ? 0.5 : 1,
              }}
            >
              Extras
            </button>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: matchSetup?.rules?.deadBallAllowed ? '1fr 1fr' : '1fr',
            gap: '10px',
            marginBottom: '12px',
          }}>
            <button
              onClick={handleWicket}
              disabled={!!pendingBallEvent}
              style={{
                fontSize: '16px',
                fontWeight: 600,
                padding: '14px',
                background: 'rgba(244, 67, 54, 0.1)',
                border: `2px solid ${COLORS.WARNING}`,
                borderRadius: '8px',
                color: COLORS.WARNING,
                cursor: (pendingBallEvent || isFrozen) ? 'not-allowed' : 'pointer',
                opacity: (pendingBallEvent || isFrozen) ? 0.5 : 1,
              }}
            >
              Wicket
            </button>
            {matchSetup?.rules?.deadBallAllowed && (
              <button
                onClick={handleDeadBall}
                disabled={!!pendingBallEvent}
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  padding: '14px',
                  background: COLORS.CARD_BG,
                  border: `2px solid ${COLORS.BLUE_GREY}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: (pendingBallEvent || isFrozen) ? 'not-allowed' : 'pointer',
                  opacity: (pendingBallEvent || isFrozen) ? 0.5 : 1,
                }}
              >
                Dead Ball
              </button>
            )}
          </div>

          {/* Overthrow Button - Only visible when there's a pending ball event */}
          {pendingBallEvent && (
            <div style={{ marginBottom: '12px' }}>
              <button
                onClick={handleOverthrow}
                disabled={isFrozen}
                style={{
                  width: '100%',
                  fontSize: '16px',
                  fontWeight: 600,
                  padding: '14px',
                  background: COLORS.CARD_BG,
                  border: `2px solid ${COLORS.BLUE_GREY}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: isFrozen ? 'not-allowed' : 'pointer',
                  opacity: isFrozen ? 0.5 : 1,
                }}
              >
                + Overthrow
              </button>
            </div>
          )}

          {/* Confirm Ball Button */}
          {pendingBallEvent && (
            <div style={{ marginBottom: '12px' }}>
              <button
                onClick={handleConfirmBall}
                style={{
                  width: '100%',
                  fontSize: '18px',
                  fontWeight: 700,
                  padding: '18px',
                  background: COLORS.SUCCESS,
                  border: `2px solid ${COLORS.SUCCESS}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: isFrozen ? 'not-allowed' : 'pointer',
                  opacity: isFrozen ? 0.5 : 1,
                }}
              >
                ✓ Confirm Ball {pendingBallEvent.runs.overthrow > 0 && `(+${pendingBallEvent.runs.overthrow} OV)`}
              </button>
              <button
                onClick={() => {
                  if (isFrozen) {
                    alert('Scoring is frozen. Please unfreeze to continue scoring.');
                    return;
                  }
                  setPendingBallEvent(null);
                }}
                style={{
                  width: '100%',
                  fontSize: '14px',
                  padding: '12px',
                  marginTop: '8px',
                  background: COLORS.CARD_BG,
                  border: `1px solid ${COLORS.BORDER}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_SECONDARY,
                  cursor: isFrozen ? 'not-allowed' : 'pointer',
                  opacity: isFrozen ? 0.5 : 1,
                }}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Control Buttons */}
          {!pendingBallEvent && (
            <div style={{
              borderTop: `1px solid ${COLORS.BORDER}`,
              paddingTop: '12px',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '10px',
              marginBottom: '12px',
            }}>
              {undoAllowed && (
                <button
                  onMouseDown={handleUndoPress}
                  onMouseUp={handleUndoRelease}
                  onMouseLeave={handleUndoRelease}
                  onTouchStart={handleUndoPress}
                  onTouchEnd={handleUndoRelease}
                  disabled={currentInnings.ballEvents.length === 0}
                  style={{
                    fontSize: '14px',
                    padding: '12px',
                    background: COLORS.CARD_BG,
                    border: `1px solid ${COLORS.BORDER}`,
                    borderRadius: '8px',
                    color: COLORS.TEXT_SECONDARY,
                    cursor: (currentInnings.ballEvents.length === 0 || isFrozen) ? 'not-allowed' : 'pointer',
                    opacity: (currentInnings.ballEvents.length === 0 || isFrozen) ? 0.5 : 1,
                  }}
                >
                  ↺ Undo (Hold)
                </button>
              )}
              <button
                onClick={handleFreeze}
                style={{
                  fontSize: '14px',
                  padding: '12px',
                  background: COLORS.CARD_BG,
                  border: `1px solid ${COLORS.BORDER}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: 'pointer',
                }}
              >
                {isFrozen ? 'Unfreeze' : 'Freeze'}
              </button>
            </div>
          )}


          {/* End Innings Button */}
          {!pendingBallEvent && (
            <button
              onClick={handleEndInnings}
              style={{
                width: '100%',
                fontSize: '14px',
                padding: '12px',
                background: 'rgba(244, 67, 54, 0.1)',
                border: `1px solid ${COLORS.WARNING}`,
                borderRadius: '8px',
                color: COLORS.WARNING,
                cursor: isFrozen ? 'not-allowed' : 'pointer',
                opacity: isFrozen ? 0.5 : 1,
              }}
            >
              End Innings
            </button>
          )}
        </div>
      )}

      {/* Read-only banner */}
      {readOnly && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(244, 67, 54, 0.1)',
          borderTop: `1px solid ${COLORS.WARNING}`,
        }}>
          <p style={{
            color: COLORS.WARNING,
            textAlign: 'center',
            fontWeight: 600,
            margin: 0,
            fontSize: '14px',
          }}>
            Access expired. Scoring disabled.
          </p>
        </div>
      )}

      {/* Modals */}
      {showWicketModal && currentInnings && currentInnings.strikerId && currentInnings.nonStrikerId && currentInnings.currentBowlerId && teamTossData && (
        <WicketSelectionModal
          currentStriker={{
            id: currentInnings.strikerId,
            name: getPlayerName(currentInnings.strikerId),
          }}
          currentNonStriker={{
            id: currentInnings.nonStrikerId,
            name: getPlayerName(currentInnings.nonStrikerId),
          }}
          currentBowler={{
            id: currentInnings.currentBowlerId,
            name: getPlayerName(currentInnings.currentBowlerId),
          }}
          battingTeamPlayers={
            teamTossData.teams.teamA.id === teamTossData.derived.battingFirstTeamId
              ? teamTossData.teams.teamA.squad.filter(p => teamTossData.teams.teamA.playingXI.includes(p.id))
              : teamTossData.teams.teamB.squad.filter(p => teamTossData.teams.teamB.playingXI.includes(p.id))
          }
          bowlingTeamPlayers={
            teamTossData.teams.teamA.id === teamTossData.derived.bowlingFirstTeamId
              ? teamTossData.teams.teamA.squad.filter(p => teamTossData.teams.teamA.playingXI.includes(p.id))
              : teamTossData.teams.teamB.squad.filter(p => teamTossData.teams.teamB.playingXI.includes(p.id))
          }
          matchRules={{
            localRuleWicketAllowed: matchSetup?.rules?.localRuleWicketAllowed || false,
          }}
          readOnly={readOnly}
          onConfirm={handleConfirmWicket}
          onCancel={() => setShowWicketModal(false)}
        />
      )}

      {/* Player Selection Modals */}
      {(showStrikerModal || showNonStrikerModal || showBowlerModal) && teamTossData && (
        <PlayerSelectionModal
          teamName={
            showStrikerModal ? 'Select Striker' :
            showNonStrikerModal ? 'Select Non-Striker' :
            'Select Bowler'
          }
          players={
            showBowlerModal
              ? [...teamTossData.teams.teamA.squad, ...teamTossData.teams.teamB.squad].filter(p =>
                  teamTossData.teams.teamA.id === teamTossData.derived.bowlingFirstTeamId
                    ? teamTossData.teams.teamA.playingXI.includes(p.id)
                    : teamTossData.teams.teamB.playingXI.includes(p.id)
                )
              : [...teamTossData.teams.teamA.squad, ...teamTossData.teams.teamB.squad].filter(p => {
                  const isInBattingTeam = teamTossData.teams.teamA.id === teamTossData.derived.battingFirstTeamId
                    ? teamTossData.teams.teamA.playingXI.includes(p.id)
                    : teamTossData.teams.teamB.playingXI.includes(p.id);
                  const isNotDismissed = !dismissedBatsmen.includes(p.id);
                  // For striker/non-striker: cannot select same player as the other
                  const isNotOtherBatsman = showStrikerModal 
                    ? p.id !== currentInnings?.nonStrikerId
                    : p.id !== currentInnings?.strikerId;
                  return isInBattingTeam && isNotDismissed && isNotOtherBatsman;
                })
          }
          playingXI={[]}
          onAddPlayer={() => {}}
          onUpdatePlayer={() => {}}
          onRemovePlayer={() => {}}
          onTogglePlayingXI={() => {}}
          onSelectPlayer={(playerId) => {
            if (showStrikerModal) {
              setStriker(playerId);
              setShowStrikerModal(false);
            } else if (showNonStrikerModal) {
              setNonStriker(playerId);
              setShowNonStrikerModal(false);
            } else if (showBowlerModal) {
              setBowler(playerId);
              setShowBowlerModal(false);
            }
          }}
          onClose={() => {
            setShowStrikerModal(false);
            setShowNonStrikerModal(false);
            setShowBowlerModal(false);
          }}
          editable={false}
        />
      )}

      {/* Extras Selection Modal */}
      {showExtrasSelectionModal && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowExtrasSelectionModal(false)} />
          <div className="broadcast-popup" style={{ maxWidth: '400px', background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}` }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>Select Extras Type</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <button
                onClick={handleExtrasWide}
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  padding: '16px',
                  background: COLORS.CARD_BG,
                  border: `2px solid ${COLORS.ORANGE}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: 'pointer',
                }}
              >
                Wide
              </button>
              <button
                onClick={handleExtrasNoBall}
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  padding: '16px',
                  background: COLORS.CARD_BG,
                  border: `2px solid ${COLORS.ORANGE}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: 'pointer',
                }}
              >
                No Ball
              </button>
              <button
                onClick={handleByes}
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  padding: '16px',
                  background: COLORS.CARD_BG,
                  border: `2px solid ${COLORS.YELLOW}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: 'pointer',
                }}
              >
                Byes
              </button>
              <button
                onClick={handleLegByes}
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  padding: '16px',
                  background: COLORS.CARD_BG,
                  border: `2px solid ${COLORS.YELLOW}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: 'pointer',
                }}
              >
                Leg Byes
              </button>
            </div>
            <button
              onClick={() => setShowExtrasSelectionModal(false)}
              style={{
                width: '100%',
                padding: '12px',
                background: COLORS.CARD_BG,
                border: `1px solid ${COLORS.BORDER}`,
                borderRadius: '8px',
                color: COLORS.TEXT_SECONDARY,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {/* Extras Modal (Wide/No Ball) */}
      {showExtrasModal && pendingExtras && (
        <>
          <div className="broadcast-overlay" onClick={() => { setShowExtrasModal(false); setPendingExtras(null); setSelectedAdditionalRuns(null); }} />
          <div className="broadcast-popup" style={{ maxWidth: '400px', background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}` }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>
              {pendingExtras.type === 'WIDE' ? 'Wide' : 'No Ball'} - Additional Runs
            </h2>
            {selectedAdditionalRuns === null ? (
              <>
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>
                    Select additional runs (0-6):
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                    {[0, 1, 2, 3, 4, 5, 6].map(runs => (
                      <button
                        key={runs}
                        onClick={() => {
                          if (pendingExtras.type === 'NO_BALL') {
                            setSelectedAdditionalRuns(runs);
                          } else {
                            handleConfirmExtras(runs, 0);
                          }
                        }}
                        style={{
                          fontSize: '18px',
                          fontWeight: 700,
                          padding: '12px',
                          minHeight: '50px',
                          background: COLORS.PRIMARY,
                          border: `2px solid ${COLORS.PRIMARY}`,
                          borderRadius: '8px',
                          color: COLORS.TEXT_PRIMARY,
                          cursor: 'pointer',
                        }}
                      >
                        {runs}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => { setShowExtrasModal(false); setPendingExtras(null); setSelectedAdditionalRuns(null); }}
                  style={{ 
                    width: '100%',
                    padding: '12px',
                    background: COLORS.CARD_BG,
                    border: `1px solid ${COLORS.BORDER}`,
                    borderRadius: '8px',
                    color: COLORS.TEXT_SECONDARY,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>
                    Additional runs: {selectedAdditionalRuns} • Select bat runs (if any):
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                    {[0, 1, 2, 3, 4, 5, 6].map(runs => (
                      <button
                        key={runs}
                        onClick={() => handleConfirmExtras(selectedAdditionalRuns, runs)}
                        style={{
                          fontSize: '16px',
                          padding: '10px',
                          minHeight: '45px',
                          background: COLORS.CARD_BG,
                          border: `1px solid ${COLORS.BORDER}`,
                          borderRadius: '8px',
                          color: COLORS.TEXT_PRIMARY,
                          cursor: 'pointer',
                        }}
                      >
                        {runs}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedAdditionalRuns(null)}
                  style={{ 
                    width: '100%', 
                    marginBottom: '8px',
                    padding: '12px',
                    background: COLORS.CARD_BG,
                    border: `1px solid ${COLORS.BORDER}`,
                    borderRadius: '8px',
                    color: COLORS.TEXT_SECONDARY,
                    cursor: 'pointer',
                  }}
                >
                  Back
                </button>
                <button
                  onClick={() => { setShowExtrasModal(false); setPendingExtras(null); setSelectedAdditionalRuns(null); }}
                  style={{ 
                    width: '100%',
                    padding: '12px',
                    background: COLORS.CARD_BG,
                    border: `1px solid ${COLORS.BORDER}`,
                    borderRadius: '8px',
                    color: COLORS.TEXT_SECONDARY,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* Dead Ball Modal */}
      {showDeadBallModal && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowDeadBallModal(false)} />
          <div className="broadcast-popup" style={{ background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}` }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>Dead Ball</h2>
            <div className="form-group">
              <label className="label" style={{ color: COLORS.TEXT_SECONDARY }}>Reason (optional)</label>
              <input
                type="text"
                className="input"
                placeholder="e.g., Umpire call, disturbance"
                id="dead-ball-reason"
                style={{
                  background: COLORS.BACKGROUND,
                  border: `1px solid ${COLORS.BORDER}`,
                  color: COLORS.TEXT_PRIMARY,
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                onClick={() => setShowDeadBallModal(false)}
                style={{ 
                  flex: 1,
                  padding: '12px',
                  background: COLORS.CARD_BG,
                  border: `1px solid ${COLORS.BORDER}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_SECONDARY,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeadBall}
                style={{ 
                  flex: 1,
                  padding: '12px',
                  background: COLORS.PRIMARY,
                  border: `2px solid ${COLORS.PRIMARY}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  cursor: 'pointer',
                }}
              >
                Confirm Dead Ball
              </button>
            </div>
          </div>
        </>
      )}

      {/* Byes Modal */}
      {showByesModal && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowByesModal(false)} />
          <div className="broadcast-popup" style={{ maxWidth: '400px', background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}` }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>Byes - Select Runs</h2>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>
                Select runs scored (0-6):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {[0, 1, 2, 3, 4, 5, 6].map(runs => (
                  <button
                    key={runs}
                    onClick={() => handleConfirmByes(runs)}
                    style={{
                      fontSize: '18px',
                      fontWeight: 700,
                      padding: '12px',
                      minHeight: '50px',
                      background: COLORS.YELLOW,
                      border: `2px solid ${COLORS.YELLOW}`,
                      borderRadius: '8px',
                      color: COLORS.TEXT_PRIMARY,
                      cursor: 'pointer',
                    }}
                  >
                    {runs}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setShowByesModal(false)}
              style={{ 
                width: '100%',
                padding: '12px',
                background: COLORS.CARD_BG,
                border: `1px solid ${COLORS.BORDER}`,
                borderRadius: '8px',
                color: COLORS.TEXT_SECONDARY,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {/* Leg Byes Modal */}
      {showLegByesModal && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowLegByesModal(false)} />
          <div className="broadcast-popup" style={{ maxWidth: '400px', background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}` }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>Leg Byes - Select Runs</h2>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>
                Select runs scored (0-6):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {[0, 1, 2, 3, 4, 5, 6].map(runs => (
                  <button
                    key={runs}
                    onClick={() => handleConfirmLegByes(runs)}
                    style={{
                      fontSize: '18px',
                      fontWeight: 700,
                      padding: '12px',
                      minHeight: '50px',
                      background: COLORS.YELLOW,
                      border: `2px solid ${COLORS.YELLOW}`,
                      borderRadius: '8px',
                      color: COLORS.TEXT_PRIMARY,
                      cursor: 'pointer',
                    }}
                  >
                    {runs}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setShowLegByesModal(false)}
              style={{ 
                width: '100%',
                padding: '12px',
                background: COLORS.CARD_BG,
                border: `1px solid ${COLORS.BORDER}`,
                borderRadius: '8px',
                color: COLORS.TEXT_SECONDARY,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {/* Overthrow Modal */}
      {showOverthrowModal && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowOverthrowModal(false)} />
          <div className="broadcast-popup" style={{ maxWidth: '400px', background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}` }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>Overthrow - Select Runs</h2>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>
                Select overthrow runs (0-6):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {[0, 1, 2, 3, 4, 5, 6].map(runs => (
                  <button
                    key={runs}
                    onClick={() => handleConfirmOverthrow(runs)}
                    style={{
                      fontSize: '18px',
                      fontWeight: 700,
                      padding: '12px',
                      minHeight: '50px',
                      background: COLORS.BLUE_GREY,
                      border: `2px solid ${COLORS.BLUE_GREY}`,
                      borderRadius: '8px',
                      color: COLORS.TEXT_PRIMARY,
                      cursor: 'pointer',
                    }}
                  >
                    {runs}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setShowOverthrowModal(false)}
              style={{ 
                width: '100%',
                padding: '12px',
                background: COLORS.CARD_BG,
                border: `1px solid ${COLORS.BORDER}`,
                borderRadius: '8px',
                color: COLORS.TEXT_SECONDARY,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}

      {/* Change Bowler Modal */}
      {showChangeBowlerModal && currentOver && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowChangeBowlerModal(false)} />
          <div className="broadcast-popup" style={{ background: COLORS.CARD_BG, border: `1px solid ${COLORS.BORDER}`, maxWidth: '400px' }}>
            <h2 style={{ marginBottom: '16px', color: COLORS.TEXT_PRIMARY }}>Change Bowler</h2>
            <div style={{ marginBottom: '16px', padding: '12px', background: COLORS.BACKGROUND, borderRadius: '6px' }}>
              <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>Current Over:</div>
              <div style={{ fontSize: '14px', color: COLORS.TEXT_PRIMARY }}>
                {currentOver.balls.length} ball{currentOver.balls.length !== 1 ? 's' : ''} • {currentOver.totalRuns} runs • {currentOver.totalWickets} wicket{currentOver.totalWickets !== 1 ? 's' : ''}
              </div>
            </div>
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '12px', color: COLORS.TEXT_SECONDARY, marginBottom: '8px' }}>Choose an option:</div>
              <button
                onClick={handleChangeBowlerKeep}
                style={{
                  width: '100%',
                  padding: '14px',
                  marginBottom: '10px',
                  background: COLORS.SUCCESS,
                  border: `2px solid ${COLORS.SUCCESS}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ✓ Continue with Remaining Balls
              </button>
              <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginBottom: '12px', textAlign: 'center' }}>
                New bowler continues this over ({6 - currentOver.balls.length} balls remaining)
              </div>
              <button
                onClick={handleChangeBowlerFresh}
                style={{
                  width: '100%',
                  padding: '14px',
                  marginBottom: '8px',
                  background: COLORS.PRIMARY,
                  border: `2px solid ${COLORS.PRIMARY}`,
                  borderRadius: '8px',
                  color: COLORS.TEXT_PRIMARY,
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                🔄 Fresh 6 Balls
              </button>
              <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, marginBottom: '12px', textAlign: 'center' }}>
                Complete current over, keep runs/wickets, start new over with 6 fresh balls
              </div>
              <button
                onClick={handleChangeBowlerUndo}
                style={{
                  width: '100%',
                  padding: '14px',
                  marginBottom: '10px',
                  background: 'rgba(244, 67, 54, 0.1)',
                  border: `2px solid ${COLORS.WARNING}`,
                  borderRadius: '8px',
                  color: COLORS.WARNING,
                  fontSize: '14px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ↺ Undo This Over
              </button>
              <div style={{ fontSize: '11px', color: COLORS.TEXT_SECONDARY, textAlign: 'center' }}>
                Remove all runs, wickets, and balls from this over
              </div>
            </div>
            <button
              onClick={() => setShowChangeBowlerModal(false)}
              style={{
                width: '100%',
                padding: '12px',
                background: COLORS.CARD_BG,
                border: `1px solid ${COLORS.BORDER}`,
                borderRadius: '8px',
                color: COLORS.TEXT_SECONDARY,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
