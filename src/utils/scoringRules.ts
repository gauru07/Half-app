/**
 * Cricket Scoring Rules
 * Core logic for scoring, strike rotation, over management
 */

import type { BallEvent, BallType } from '../types/ballEvent';
import type { Over } from '../types/innings';

/**
 * Check if strike should rotate
 * Odd runs (1, 3) rotate strike
 * Even runs (0, 2, 4, 6) don't rotate
 * Wickets rotate if odd runs completed
 */
export function shouldRotateStrike(runs: number): boolean {
  return runs % 2 === 1;
}

/**
 * Check if over is complete
 * Over completes after 6 legal balls
 */
export function isOverComplete(currentOver: Over | null): boolean {
  if (!currentOver) return false;
  return currentOver.balls.length >= 6;
}

/**
 * Check if ball type increments legal ball count
 */
export function isLegalBall(type: BallType): boolean {
  return type === 'LEGAL';
}

/**
 * Calculate total runs from ball event
 */
export function calculateTotalRuns(event: BallEvent): number {
  return event.runs.bat + event.runs.extras + event.runs.overthrow;
}

/**
 * Get next over number
 */
export function getNextOverNumber(completedOvers: Over[]): number {
  return completedOvers.length;
}

/**
 * Check if bowler can bowl more overs
 */
export function canBowlerBowlMore(
  bowlerId: string,
  completedOvers: Over[],
  currentOver: Over | null,
  maxOversPerBowler: number
): boolean {
  const bowlerOvers = completedOvers.filter(o => o.bowlerId === bowlerId).length;
  const isBowlingCurrent = currentOver?.bowlerId === bowlerId;
  const currentOverCount = isBowlingCurrent ? 1 : 0;
  
  return bowlerOvers + currentOverCount < maxOversPerBowler;
}
