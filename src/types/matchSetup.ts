/**
 * Match Setup Data Model
 * Mandatory structure for match configuration
 */

export interface MatchSetupMeta {
  matchName: string; // REQUIRED
  tournamentName: string; // Optional
  ground: string; // Optional
  location: string; // Optional
}

export interface MatchSetupFormat {
  oversPerInnings: number; // REQUIRED, > 0
  powerplayOvers: number; // 0 allowed, must be ≤ oversPerInnings
  maxOversPerBowler: number; // REQUIRED, must be ≤ oversPerInnings
}

export interface MatchSetupRules {
  overCancellationEnabled: boolean;
  overCancellationAfterNoBalls: number; // If enabled
  deadBallAllowed: boolean;
  localRuleWicketAllowed: boolean;
}

export interface MatchSetupSafety {
  undoAllowed: boolean;
  confirmBeforeEndOver: boolean;
  confirmBeforeEndInnings: boolean;
  freezeScoringAllowed: boolean;
}

export interface MatchSetupBranding {
  showAppWatermark: boolean;
  tournamentDisplayName: string;
  streamDisplayName: string;
  organizerLogo: string | null; // PNG only
}

export interface MatchSetupSystem {
  editable: boolean; // false after match goes LIVE
  lockedAtUTC: string | null; // ISO 8601
  lastSavedUTC: string; // ISO 8601
}

export interface MatchSetup {
  meta: MatchSetupMeta;
  format: MatchSetupFormat;
  rules: MatchSetupRules;
  safety: MatchSetupSafety;
  branding: MatchSetupBranding;
  system: MatchSetupSystem;
}

export interface MatchSetupValidation {
  isValid: boolean;
  errors: {
    matchName?: string;
    oversPerInnings?: string;
    powerplayOvers?: string;
    maxOversPerBowler?: string;
  };
}
