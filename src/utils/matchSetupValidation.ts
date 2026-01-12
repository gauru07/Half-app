/**
 * Match Setup Validation Logic
 * Ensures all rules are valid before match can start
 */

import type { MatchSetup, MatchSetupValidation } from '../types/matchSetup';

export function validateMatchSetup(setup: MatchSetup): MatchSetupValidation {
  const errors: MatchSetupValidation['errors'] = {};

  // Validate Match Name (REQUIRED)
  if (!setup.meta.matchName || setup.meta.matchName.trim().length === 0) {
    errors.matchName = 'Match name is required';
  }

  // Validate Overs per Innings (REQUIRED, > 0)
  if (!setup.format.oversPerInnings || setup.format.oversPerInnings <= 0) {
    errors.oversPerInnings = 'Overs per innings must be greater than 0';
  }

  // Validate Powerplay Overs (must be ≤ overs per innings)
  if (setup.format.powerplayOvers < 0) {
    errors.powerplayOvers = 'Powerplay overs cannot be negative';
  }
  if (setup.format.oversPerInnings > 0 && 
      setup.format.powerplayOvers > setup.format.oversPerInnings) {
    errors.powerplayOvers = 'Powerplay overs cannot exceed overs per innings';
  }

  // Validate Max Overs per Bowler (REQUIRED, must be ≤ overs per innings)
  if (!setup.format.maxOversPerBowler || setup.format.maxOversPerBowler <= 0) {
    errors.maxOversPerBowler = 'Max overs per bowler must be greater than 0';
  }
  if (setup.format.oversPerInnings > 0 && 
      setup.format.maxOversPerBowler > setup.format.oversPerInnings) {
    errors.maxOversPerBowler = 'Max overs per bowler cannot exceed overs per innings';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
