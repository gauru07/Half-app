/**
 * Innings Data Model
 * Structure for innings state
 */

import type { BallEvent } from './ballEvent';

export interface Over {
  overNumber: number; // 0-indexed (0 = first over)
  bowlerId: string;
  balls: BallEvent[]; // Only LEGAL balls
  totalRuns: number;
  totalWickets: number;
  extras: number;
  wides: number; // Wide count in this over
  noBalls: number; // No-ball count in this over
  byes: number; // Bye runs in this over
  legByes: number; // Leg-bye runs in this over
  isCancelled: boolean; // True if over was cancelled
  cancellationReason?: 'excessive_no_balls' | 'excessive_wides';
}

export interface InningsExtras {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
}

export interface Innings {
  id: string;
  battingTeamId: string;
  bowlingTeamId: string;
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  currentOver: Over | null; // Current incomplete over
  completedOvers: Over[]; // Completed overs
  totalRuns: number;
  totalWickets: number;
  totalBalls: number; // Only LEGAL balls
  extras: InningsExtras; // Total extras breakdown
  isComplete: boolean;
  isFreeHit: boolean; // True if next ball is a free hit
  ballEvents: BallEvent[]; // All ball events (for undo)
  snapshots: InningsSnapshot[]; // After each over
  stateHistory: InningsSnapshot[]; // For undo (last 50 states)
}

export interface InningsSnapshot {
  timestampUTC: string;
  overNumber: number;
  state: Omit<Innings, 'snapshots' | 'ballEvents'>;
}
