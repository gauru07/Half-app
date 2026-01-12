import { useEffect, useState, useRef } from 'react';
import { useAccessStore } from '../store/accessStore';
import { useMatchStore } from '../store/matchStore';
import { useMatchSetupStore } from '../store/matchSetupStore';
import { isAccessExpired } from '../utils/accessStorage';
import { getMatchStorageState } from '../utils/matchStorage';
import '../App.css';

interface MatchSetupProps {
  matchId: string;
  onNavigate: (screen: 'home-dashboard' | 'team-toss') => void;
}

export default function MatchSetup({ matchId, onNavigate }: MatchSetupProps) {
  const { accessState } = useAccessStore();
  const { loadMatches } = useMatchStore();
  const {
    setup,
    validation,
    loadSetup,
    updateMeta,
    updateFormat,
    updateRules,
    updateSafety,
    updateBranding,
    lockSetup,
  } = useMatchSetupStore();

  const [startMatchPressed, setStartMatchPressed] = useState(false);
  const longPressTimer = useRef<number | null>(null);
  const [showLockConfirm, setShowLockConfirm] = useState(false);

  // Entry Conditions Check
  useEffect(() => {
    console.log('MatchSetup: Entry conditions check for matchId:', matchId);
    
    // Check access
    if (!accessState || isAccessExpired(accessState.expiryDateUTC)) {
      console.warn('MatchSetup: Access check failed');
      onNavigate('home-dashboard');
      return;
    }

    // Reload matches to ensure we have the latest state
    loadMatches();
    
    // Check match with retries to handle timing issues
    let retryCount = 0;
    const maxRetries = 5;
    
    const checkMatch = () => {
      const storage = getMatchStorageState();
      const match = storage.matches.find(m => m.id === matchId);
      
      console.log(`MatchSetup: Check attempt ${retryCount + 1}/${maxRetries}`);
      console.log('MatchSetup: Match found:', match);
      console.log('MatchSetup: Looking for matchId:', matchId);
      console.log('MatchSetup: All matches:', storage.matches.map(m => ({ id: m.id, status: m.matchStatus })));
      
      if (!match) {
        retryCount++;
        if (retryCount < maxRetries) {
          console.warn(`MatchSetup: Match not found, retrying in 200ms... (${retryCount}/${maxRetries})`);
          setTimeout(checkMatch, 200);
          return;
        }
        console.error('MatchSetup: Match not found after retries, redirecting to home');
        console.error('MatchSetup: Available match IDs:', storage.matches.map(m => m.id));
        alert(`Match not found: ${matchId}\n\nThis might be a timing issue. Try clicking "Continue Match" instead.`);
        onNavigate('home-dashboard');
        return;
      }

      if (match.matchStatus !== 'DRAFT') {
        console.warn('MatchSetup: Match not in DRAFT status:', match.matchStatus);
        onNavigate('home-dashboard');
        return;
      }

      // Check if another match is LIVE
      const liveMatches = storage.matches.filter(m => m.matchStatus === 'LIVE');
      if (liveMatches.length > 0 && liveMatches[0].id !== matchId) {
        console.warn('MatchSetup: Another match is LIVE');
        onNavigate('home-dashboard');
        return;
      }

      // Load setup (this will create default if not exists)
      console.log('MatchSetup: Loading setup...');
      const setupLoaded = loadSetup(matchId);
      if (!setupLoaded) {
        console.warn('MatchSetup: Failed to load setup, but continuing anyway (will use defaults)');
        // Don't redirect - let the component handle default setup
      } else {
        console.log('MatchSetup: Setup loaded successfully');
      }
    };

    // Start checking immediately, then with delays
    checkMatch();
  }, [matchId, accessState, loadSetup, loadMatches, onNavigate]);

  // Long-press handler for Start Match button
  const handleStartMatchPress = () => {
    setStartMatchPressed(true);
    longPressTimer.current = window.setTimeout(() => {
      if (validation?.isValid) {
        setShowLockConfirm(true);
      }
      setStartMatchPressed(false);
    }, 1000); // 1 second long-press
  };

  const handleStartMatchRelease = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    setStartMatchPressed(false);
  };

  const handleConfirmStartMatch = () => {
    console.log('MatchSetup: Confirming start match...');
    const success = lockSetup();
    console.log('MatchSetup: Lock setup result:', success);
    
    if (success) {
      setShowLockConfirm(false);
      console.log('MatchSetup: Navigating to team-toss...');
      onNavigate('team-toss');
    } else {
      console.error('MatchSetup: Failed to lock setup');
      // Keep dialog open or show error
    }
  };

  if (!setup) {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-secondary)' }}>Loading match setup...</p>
        </div>
      </div>
    );
  }

  const canStartMatch = validation?.isValid && setup.system.editable;

  return (
    <div className="app">
      <div className="container" style={{ paddingBottom: '16px' }}>
        {/* Top Bar */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '4px' }}>
            Match Setup
          </h1>
          {setup.meta.matchName && (
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '4px' }}>
              {setup.meta.matchName}
            </p>
          )}
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: 0 }}>
            All rules will be locked after match starts
          </p>
        </div>

        {/* Section A - Basic Match Details */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
            Basic Match Details
          </h2>
          
          <div className="form-group">
            <label className="label">Match Name *</label>
            <input
              type="text"
              className="input"
              value={setup.meta.matchName}
              onChange={(e) => updateMeta({ matchName: e.target.value })}
              placeholder="Enter match name"
              disabled={!setup.system.editable}
            />
            {validation?.errors.matchName && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '4px' }}>
                {validation.errors.matchName}
              </p>
            )}
          </div>

          <div className="form-group">
            <label className="label">Tournament Name</label>
            <input
              type="text"
              className="input"
              value={setup.meta.tournamentName}
              onChange={(e) => updateMeta({ tournamentName: e.target.value })}
              placeholder="Optional"
              disabled={!setup.system.editable}
            />
          </div>

          <div className="form-group">
            <label className="label">Ground / Location</label>
            <input
              type="text"
              className="input"
              value={setup.meta.ground}
              onChange={(e) => updateMeta({ ground: e.target.value })}
              placeholder="Optional"
              disabled={!setup.system.editable}
            />
          </div>
        </div>

        {/* Section B - Match Format */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
            Match Format
          </h2>
          
          <div className="form-group">
            <label className="label">Overs per Innings *</label>
            <input
              type="number"
              className="input"
              value={setup.format.oversPerInnings}
              onChange={(e) => {
                const value = parseInt(e.target.value) || 0;
                updateFormat({ oversPerInnings: value });
              }}
              min="1"
              disabled={!setup.system.editable}
            />
            {validation?.errors.oversPerInnings && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '4px' }}>
                {validation.errors.oversPerInnings}
              </p>
            )}
          </div>

          <div className="form-group">
            <label className="label">Powerplay Overs</label>
            <input
              type="number"
              className="input"
              value={setup.format.powerplayOvers}
              onChange={(e) => {
                const value = parseInt(e.target.value) || 0;
                updateFormat({ powerplayOvers: value });
              }}
              min="0"
              max={setup.format.oversPerInnings}
              disabled={!setup.system.editable}
            />
            {validation?.errors.powerplayOvers && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '4px' }}>
                {validation.errors.powerplayOvers}
              </p>
            )}
          </div>

          <div className="form-group">
            <label className="label">Max Overs per Bowler *</label>
            <input
              type="number"
              className="input"
              value={setup.format.maxOversPerBowler}
              onChange={(e) => {
                const value = parseInt(e.target.value) || 0;
                updateFormat({ maxOversPerBowler: value });
              }}
              min="1"
              max={setup.format.oversPerInnings}
              disabled={!setup.system.editable}
            />
            {validation?.errors.maxOversPerBowler && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '4px' }}>
                {validation.errors.maxOversPerBowler}
              </p>
            )}
          </div>
        </div>

        {/* Section C - Over & Ball Rules */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
            Over & Ball Rules
          </h2>
          
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.rules.overCancellationEnabled}
                onChange={(e) => updateRules({ overCancellationEnabled: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Enable Over Cancellation Rules</span>
            </label>
          </div>

          {setup.rules.overCancellationEnabled && (
            <div className="form-group">
              <label className="label">Cancel after X no-balls</label>
              <input
                type="number"
                className="input"
                value={setup.rules.overCancellationAfterNoBalls}
                onChange={(e) => {
                  const value = parseInt(e.target.value) || 0;
                  updateRules({ overCancellationAfterNoBalls: value });
                }}
                min="0"
                disabled={!setup.system.editable}
              />
            </div>
          )}

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.rules.deadBallAllowed}
                onChange={(e) => updateRules({ deadBallAllowed: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Dead / Void Ball Allowed</span>
            </label>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.rules.localRuleWicketAllowed}
                onChange={(e) => updateRules({ localRuleWicketAllowed: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Local Rule Wicket Allowed (Out - Umpire Decision)</span>
            </label>
          </div>
        </div>

        {/* Section D - Safety & Usability */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
            Safety & Usability
          </h2>
          
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.safety.undoAllowed}
                onChange={(e) => updateSafety({ undoAllowed: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Undo last ball allowed</span>
            </label>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.safety.confirmBeforeEndOver}
                onChange={(e) => updateSafety({ confirmBeforeEndOver: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Confirm before end over</span>
            </label>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.safety.confirmBeforeEndInnings}
                onChange={(e) => updateSafety({ confirmBeforeEndInnings: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Confirm before end innings</span>
            </label>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.safety.freezeScoringAllowed}
                onChange={(e) => updateSafety({ freezeScoringAllowed: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Freeze scoring allowed</span>
            </label>
          </div>
        </div>

        {/* Section E - Broadcast & Branding */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
            Broadcast & Branding
          </h2>
          
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={setup.branding.showAppWatermark}
                onChange={(e) => updateBranding({ showAppWatermark: e.target.checked })}
                disabled={!setup.system.editable}
                style={{ width: '20px', height: '20px' }}
              />
              <span>Show app watermark</span>
            </label>
          </div>

          <div className="form-group">
            <label className="label">Tournament Display Name</label>
            <input
              type="text"
              className="input"
              value={setup.branding.tournamentDisplayName}
              onChange={(e) => updateBranding({ tournamentDisplayName: e.target.value })}
              placeholder="Optional"
              disabled={!setup.system.editable}
            />
          </div>

          <div className="form-group">
            <label className="label">Stream Display Name</label>
            <input
              type="text"
              className="input"
              value={setup.branding.streamDisplayName}
              onChange={(e) => updateBranding({ streamDisplayName: e.target.value })}
              placeholder="Optional"
              disabled={!setup.system.editable}
            />
          </div>
        </div>

        {/* Start Match Button */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <button
            className="button button-primary"
            disabled={!canStartMatch}
            onMouseDown={handleStartMatchPress}
            onMouseUp={handleStartMatchRelease}
            onMouseLeave={handleStartMatchRelease}
            onTouchStart={handleStartMatchPress}
            onTouchEnd={handleStartMatchRelease}
            style={{
              width: '100%',
              fontSize: '18px',
              padding: '16px',
              opacity: startMatchPressed ? 0.8 : 1,
              transition: 'opacity 0.2s',
            }}
          >
            {startMatchPressed ? 'Hold to Confirm...' : 'Start Match (Hold 1s)'}
          </button>
          {!canStartMatch && (
            <p style={{ 
              color: 'var(--text-muted)', 
              fontSize: '12px', 
              marginTop: '12px',
              textAlign: 'center',
            }}>
              Complete all required fields to start match
            </p>
          )}
        </div>
      </div>

      {/* Lock Confirmation Dialog */}
      {showLockConfirm && (
        <>
          <div 
            className="broadcast-overlay" 
            onClick={() => setShowLockConfirm(false)}
          />
          <div className="broadcast-popup">
            <h2 style={{ marginBottom: '16px', textAlign: 'center' }}>
              Lock Match Setup?
            </h2>
            <p style={{ marginBottom: '24px', color: 'var(--text-secondary)', textAlign: 'center' }}>
              Once you start the match, these rules cannot be changed. Are you sure?
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="button button-secondary"
                onClick={() => setShowLockConfirm(false)}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                className="button button-primary"
                onClick={handleConfirmStartMatch}
                style={{ flex: 1 }}
              >
                Lock & Start
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
