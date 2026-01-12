/**
 * Ball Event Data Model
 * Non-negotiable structure for every scoring action
 */

export type BallType = 'LEGAL' | 'WIDE' | 'NO_BALL' | 'DEAD';

export type WicketType = 
  | 'BOWLED'
  | 'CAUGHT'
  | 'LBW'
  | 'RUN_OUT'
  | 'STUMPED'
  | 'HIT_WICKET'
  | 'RETIRED_HURT'
  | 'RETIRED_NOT_OUT'
  | 'OUT_UMPIRE'; // Local rule

export interface BallEventRuns {
  bat: number; // Runs scored by batsman
  extras: number; // Extra runs (wide, no-ball, etc.)
  overthrow: number; // Overthrow runs
}

export interface BallEventWicket {
  type: WicketType;
  batterId: string;
  bowlerCredit: boolean; // true if bowler gets credit
  fielderId?: string; // For caught, run-out, stumped
  runsCompleted?: number; // For run-out
  overthrowRuns?: number; // Overthrow runs after wicket
  withoutBallBowled?: boolean; // For run-out without ball bowled
}

export interface BallEvent {
  id: string;
  timestampUTC: string; // ISO 8601
  type: BallType;
  runs: BallEventRuns;
  wicket: BallEventWicket | null;
  // State before this ball
  strikerBefore: string | null; // Player ID
  nonStrikerBefore: string | null; // Player ID
  bowlerBefore: string | null; // Player ID
  overBefore: number; // Over number (e.g., 5.3 means 5 overs + 3 balls)
  scoreBefore: {
    runs: number;
    wickets: number;
  };
}
