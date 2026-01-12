import { useEffect, useState } from 'react';
import { useAccessStore } from '../store/accessStore';
import { useMatchStore } from '../store/matchStore';
import { isAccessExpired } from '../utils/accessStorage';
import { saveMatches, getMatchStorageState } from '../utils/matchStorage';
import { performMatchCleanup, exportMatchesAsText } from '../utils/matchCleanup';
import { checkMatchIntegrity } from '../utils/matchIntegrity';
import CompletedMatches from './CompletedMatches';
import type { StoredMatch } from '../types/match';
import '../App.css';

interface HomeDashboardProps {
  onNavigate: (screen: 'match-setup' | 'live-scoring' | 'completed-matches' | 'settings', matchId?: string) => void;
  initialData?: {
    liveMatch?: StoredMatch | null;
    lastActiveMatch?: StoredMatch | null;
    matches?: StoredMatch[];
    accessExpired?: boolean;
  };
}

export default function HomeDashboard({ onNavigate, initialData }: HomeDashboardProps) {
  const { accessState } = useAccessStore();
  const { matches, loadMatches, createNewMatch, loadMatch } = useMatchStore();
  const [showCompletedMatches, setShowCompletedMatches] = useState(false);
  const [cleanupPerformed, setCleanupPerformed] = useState(false);
  const [integrityError, setIntegrityError] = useState<string | null>(null);
  const [isCreatingMatch, setIsCreatingMatch] = useState(false);

  // Load matches on mount
  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  // Step 1: Access Status Check (Always Run First)
  const currentDateUTC = new Date();
  const isExpired = accessState ? isAccessExpired(accessState.expiryDateUTC) : false;

  // Step 2: Match Cleanup Safety Check
  useEffect(() => {
    if (!cleanupPerformed && matches.length > 0) {
      const cleanupResult = performMatchCleanup(matches);
      
      if (cleanupResult.deletedCount > 0) {
        // Export matches before deletion
        const exportText = exportMatchesAsText(cleanupResult.matchesToDelete);
        console.log('Exported matches before deletion:', exportText);
        
        // Delete matches locally
        saveMatches(cleanupResult.matchesToKeep);
        loadMatches(); // Reload matches
        
        // TODO: Delete from Firebase
      }
      
      setCleanupPerformed(true);
    }
  }, [matches, cleanupPerformed, loadMatches]);

  // Step 3: Active Match Detection (Critical)
  const liveMatches = matches.filter(m => m.matchStatus === 'LIVE');
  const draftMatches = matches.filter(m => m.matchStatus === 'DRAFT');
  const completedMatches = matches.filter(m => 
    m.matchStatus === 'COMPLETED' || m.matchStatus === 'LOCKED'
  );

  // Integrity check
  useEffect(() => {
    const integrityCheck = checkMatchIntegrity(matches);
    if (!integrityCheck.isValid) {
      setIntegrityError(integrityCheck.error || 'Data integrity issue detected');
    } else {
      setIntegrityError(null);
    }
  }, [matches]);

  // Step 4: Dashboard Header (Read-Only)
  const getAccessStatusText = () => {
    if (!accessState) return 'No access';
    if (isExpired) return 'Access expired – Read-only mode';
    
    const expiryDate = new Date(accessState.expiryDateUTC);
    const daysRemaining = Math.ceil((expiryDate.getTime() - currentDateUTC.getTime()) / (1000 * 60 * 60 * 24));
    return `Valid for ${daysRemaining} day${daysRemaining !== 1 ? 's' : ''}`;
  };

  const getLocalDateDisplay = () => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // Step 5: Primary Action Buttons Logic
  const canStartNewMatch = !isExpired && liveMatches.length === 0;
  const canContinueMatch = (draftMatches.length > 0 || liveMatches.length > 0) && !isExpired;
  const activeMatch = liveMatches[0] || draftMatches[0] || initialData?.lastActiveMatch;

  const handleStartNewMatch = () => {
    console.log('🔍 handleStartNewMatch called');
    console.log('🔍 Current state:', {
      canStartNewMatch,
      isExpired,
      liveMatchesCount: liveMatches.length,
      draftMatchesCount: draftMatches.length,
      accessState: !!accessState
    });
    
    if (!canStartNewMatch) {
      const reason = isExpired 
        ? 'Access expired' 
        : liveMatches.length > 0 
          ? `A live match already exists (${liveMatches[0].id.substring(0, 8)}...)` 
          : 'Unknown reason';
      console.warn('❌ Cannot start new match:', reason);
      alert(`Cannot start new match: ${reason}\n\nCheck console for details or use:\ncreasecastTest.debugMatchCreation()`);
      return;
    }
    
    if (isCreatingMatch) {
      console.log('⏳ Already creating match, please wait...');
      return;
    }
    
    setIsCreatingMatch(true);
    console.log('🔄 Creating new match...');
    
    try {
      const matchId = createNewMatch();
      console.log('✅ Match created with ID:', matchId);
      
      // Immediately reload matches
      loadMatches();
      
      // Verify and navigate with retries
      let retryCount = 0;
      const maxRetries = 5;
      
      const verifyAndNavigate = () => {
        retryCount++;
        const storage = getMatchStorageState();
        const createdMatch = storage.matches.find((m: StoredMatch) => m.id === matchId);
        
        console.log(`🔍 Verification attempt ${retryCount}/${maxRetries}:`, { 
          matchId, 
          found: !!createdMatch, 
          allMatches: storage.matches.map((m: StoredMatch) => m.id),
          totalMatches: storage.matches.length
        });
        
        if (!createdMatch) {
          if (retryCount < maxRetries) {
            console.log(`⏳ Match not found yet, retrying in 200ms...`);
            setTimeout(verifyAndNavigate, 200);
            return;
          }
          console.error('❌ Match was not created properly after retries!');
          console.error('Available matches:', storage.matches);
          setIsCreatingMatch(false);
          alert(`Failed to create match after ${maxRetries} attempts.\n\nMatch ID: ${matchId}\n\nTry refreshing and clicking "Continue Match" instead.`);
          return;
        }
        
        console.log('✅ Match verified, navigating to setup...');
        console.log('🚀 Calling onNavigate with:', { screen: 'match-setup', matchId });
        
        // Navigate with matchId
        onNavigate('match-setup', matchId);
        setIsCreatingMatch(false);
      };
      
      // Start verification immediately
      verifyAndNavigate();
      
    } catch (error) {
      console.error('❌ Error creating match:', error);
      console.error('Error details:', error);
      setIsCreatingMatch(false);
      alert(`Error creating match: ${error}\n\nCheck console for details.`);
    }
  };

  const handleContinueMatch = () => {
    console.log('🔍 handleContinueMatch called', { activeMatch, isExpired });
    if (!activeMatch || isExpired) {
      console.warn('Cannot continue match:', { activeMatch: !!activeMatch, isExpired });
      return;
    }
    
    console.log('Loading match:', activeMatch.id);
    loadMatch(activeMatch.id);
    
    if (activeMatch.matchStatus === 'DRAFT') {
      console.log('Navigating to match-setup');
      onNavigate('match-setup', activeMatch.id);
    } else if (activeMatch.matchStatus === 'LIVE') {
      console.log('Navigating to live-scoring with matchId:', activeMatch.id);
      onNavigate('live-scoring', activeMatch.id);
    } else {
      console.warn('Unknown match status:', activeMatch.matchStatus);
    }
  };

  const handleLunchBreak = () => {
    // Send broadcast event: LUNCH_BREAK
    // No scoring impact
    console.log('Broadcast event: LUNCH_BREAK');
    // TODO: Send to broadcast system
  };

  // If integrity error, lock the screen
  if (integrityError) {
    return (
      <div className="app" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 100%)',
      }}>
        <div className="card" style={{ maxWidth: '600px', width: '90%', padding: '48px', textAlign: 'center' }}>
          <h2 style={{ marginBottom: '24px', color: 'var(--accent-danger)' }}>
            ⚠️ Data Integrity Issue
          </h2>
          <p style={{ marginBottom: '24px', color: 'var(--text-secondary)' }}>
            {integrityError}
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
            Multiple live matches detected. Please contact admin to resolve.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="container" style={{ paddingBottom: '16px' }}>
        {/* Dashboard Header */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '4px', lineHeight: '1.2' }}>
                CreaseCast
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: 0 }}>
                {getLocalDateDisplay()}
              </p>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ 
                padding: '6px 12px',
                background: isExpired ? 'rgba(245, 158, 11, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                border: `1px solid ${isExpired ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
                borderRadius: '6px',
                color: isExpired ? 'var(--accent-warning)' : 'var(--accent-success)',
                fontSize: '12px',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}>
                {getAccessStatusText()}
              </div>
            </div>
          </div>
        </div>

        {/* Read-Only Mode Banner */}
        {isExpired && (
          <div className="card" style={{ 
            marginBottom: '12px',
            padding: '12px 16px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
          }}>
            <p style={{ 
              color: 'var(--accent-warning)', 
              textAlign: 'center',
              fontWeight: 600,
              margin: 0,
              fontSize: '14px',
            }}>
              Access expired. Scoring disabled.
            </p>
          </div>
        )}

        {/* Primary Action Buttons */}
        <div className="grid grid-2" style={{ marginBottom: '12px' }}>
          {/* Start New Match */}
          <div className="card" style={{ padding: '16px' }}>
            <h3 style={{ marginBottom: '8px', fontSize: '16px', fontWeight: 600 }}>Start New Match</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '13px', lineHeight: '1.4' }}>
              Create a new match and begin setup.
            </p>
            <button
              className="button button-primary"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('🖱️ Start New Match button clicked!');
                console.log('Button state:', { canStartNewMatch, isExpired, liveMatchesCount: liveMatches.length, isCreatingMatch });
                if (!isCreatingMatch) {
                  handleStartNewMatch();
                }
              }}
              disabled={!canStartNewMatch || isCreatingMatch}
              style={{ 
                width: '100%', 
                fontSize: '15px', 
                padding: '12px',
                opacity: (!canStartNewMatch || isCreatingMatch) ? 0.5 : 1,
                cursor: (!canStartNewMatch || isCreatingMatch) ? 'not-allowed' : 'pointer',
                position: 'relative'
              }}
            >
              {isCreatingMatch ? 'Creating Match...' : 'Start New Match'}
            </button>
            {!canStartNewMatch && (
              <div style={{ marginTop: '8px' }}>
                <p style={{ 
                  color: 'var(--text-muted)', 
                  fontSize: '11px', 
                  textAlign: 'center',
                  lineHeight: '1.3',
                  marginBottom: '4px',
                }}>
                  {isExpired 
                    ? 'Access expired' 
                    : liveMatches.length > 0 
                      ? 'A live match already exists' 
                      : 'Not available'}
                </p>
                <p style={{ 
                  color: 'var(--text-muted)', 
                  fontSize: '10px', 
                  textAlign: 'center',
                  lineHeight: '1.3',
                  fontStyle: 'italic',
                }}>
                  💡 Use console: creasecastTest.debugMatchCreation()
                </p>
              </div>
            )}
          </div>

          {/* Continue Match */}
          <div className="card" style={{ padding: '16px' }}>
            <h3 style={{ marginBottom: '8px', fontSize: '16px', fontWeight: 600 }}>Continue Match</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '13px', lineHeight: '1.4' }}>
              {activeMatch 
                ? `Continue ${activeMatch.matchStatus === 'LIVE' ? 'live' : 'draft'} match`
                : 'No active match'}
            </p>
            <button
              className="button button-primary"
              onClick={handleContinueMatch}
              disabled={!canContinueMatch || !activeMatch}
              style={{ width: '100%', fontSize: '15px', padding: '12px' }}
            >
              Continue Match
            </button>
            {(!activeMatch || isExpired) && (
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '11px', 
                marginTop: '8px',
                textAlign: 'center',
                lineHeight: '1.3',
              }}>
                {isExpired ? 'Access expired' : 'No match to continue'}
              </p>
            )}
          </div>
        </div>

        {/* Secondary Actions */}
        <div className="grid grid-2" style={{ marginBottom: '12px' }}>
          {/* Completed Matches */}
          <div className="card" style={{ padding: '16px' }}>
            <h3 style={{ marginBottom: '8px', fontSize: '16px', fontWeight: 600 }}>Completed Matches</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '13px', lineHeight: '1.4' }}>
              View and export ({completedMatches.length})
            </p>
            <button
              className="button button-secondary"
              onClick={() => setShowCompletedMatches(true)}
              style={{ width: '100%', fontSize: '15px', padding: '12px' }}
            >
              View Completed
            </button>
          </div>

          {/* Lunch Break */}
          <div className="card" style={{ padding: '16px' }}>
            <h3 style={{ marginBottom: '8px', fontSize: '16px', fontWeight: 600 }}>Lunch Break</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '13px', lineHeight: '1.4' }}>
              Send broadcast event
            </p>
            <button
              className="button button-secondary"
              onClick={handleLunchBreak}
              disabled={liveMatches.length > 0}
              style={{ width: '100%', fontSize: '15px', padding: '12px' }}
            >
              Send Lunch Break
            </button>
            {liveMatches.length > 0 && (
              <p style={{ 
                color: 'var(--text-muted)', 
                fontSize: '11px', 
                marginTop: '8px',
                textAlign: 'center',
                lineHeight: '1.3',
              }}>
                Not available during live match
              </p>
            )}
          </div>
        </div>

        {/* Match Summary */}
        {(liveMatches.length > 0 || draftMatches.length > 0) && (
          <div className="card" style={{ padding: '16px' }}>
            <h3 style={{ marginBottom: '12px', fontSize: '16px', fontWeight: 600 }}>Active Match</h3>
            {liveMatches.length > 0 && (
              <div style={{
                padding: '12px',
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '8px',
                marginBottom: '8px',
              }}>
                <p style={{ fontWeight: 600, color: 'var(--accent-danger)', marginBottom: '4px', fontSize: '14px' }}>
                  LIVE Match
                </p>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  ID: {liveMatches[0].id.substring(0, 8)}...
                </p>
              </div>
            )}
            {draftMatches.length > 0 && (
              <div style={{
                padding: '12px',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                borderRadius: '8px',
              }}>
                <p style={{ fontWeight: 600, color: 'var(--accent-warning)', marginBottom: '4px', fontSize: '14px' }}>
                  DRAFT Match
                </p>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  ID: {draftMatches[0].id.substring(0, 8)}...
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Completed Matches Modal */}
      {showCompletedMatches && (
        <CompletedMatches
          matches={completedMatches}
          onClose={() => setShowCompletedMatches(false)}
        />
      )}
    </div>
  );
}
