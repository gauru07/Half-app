import { useEffect, useState, useRef } from 'react';
import { useAccessStore } from '../store/accessStore';
import { useMatchStore } from '../store/matchStore';
import { useTeamTossStore } from '../store/teamTossStore';
import { isAccessExpired } from '../utils/accessStorage';
import { getMatchStorageState } from '../utils/matchStorage';
import PlayerSelectionModal from './PlayerSelectionModal';
import '../App.css';

interface TeamTossProps {
  matchId: string;
  onNavigate: (screen: 'home-dashboard' | 'live-scoring') => void;
}

export default function TeamToss({ matchId, onNavigate }: TeamTossProps) {
  const { accessState } = useAccessStore();
  const { loadMatches } = useMatchStore();
  const {
    data,
    validation,
    loadTeamToss,
    updateTeamName,
    addPlayer,
    updatePlayer,
    removePlayer,
    togglePlayingXI,
    setTossWinner,
    setTossDecision,
    confirmAndGoLive,
  } = useTeamTossStore();

  const [showPlayerModal, setShowPlayerModal] = useState<'teamA' | 'teamB' | null>(null);
  const [goLivePressed, setGoLivePressed] = useState(false);
  const longPressTimer = useRef<number | null>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Entry Conditions Check
  useEffect(() => {
    console.log('TeamToss: Entry conditions check for matchId:', matchId);

    if (!matchId) {
      console.error('TeamToss: No matchId provided');
      onNavigate('home-dashboard');
      return;
    }

    // Check access
    if (!accessState || isAccessExpired(accessState.expiryDateUTC)) {
      console.warn('TeamToss: Access check failed');
      onNavigate('home-dashboard');
      return;
    }

    // Check if match exists and is DRAFT
    loadMatches();
    const storage = getMatchStorageState();
    const match = storage.matches.find(m => m.id === matchId);

    console.log('TeamToss: Match found:', match);

    if (!match) {
      console.warn('TeamToss: Match not found, redirecting to home');
      onNavigate('home-dashboard');
      return;
    }

    if (match.matchStatus !== 'DRAFT') {
      console.warn('TeamToss: Match not in DRAFT status:', match.matchStatus, '- redirecting to home');
      onNavigate('home-dashboard');
      return;
    }

    // Load team & toss
    console.log('TeamToss: Loading team & toss data...');
    const loaded = loadTeamToss(matchId);
    if (!loaded) {
      console.warn('TeamToss: Failed to load team & toss, redirecting to home');
      onNavigate('home-dashboard');
    } else {
      console.log('TeamToss: Team & toss loaded successfully');
    }
  }, [matchId, accessState, loadTeamToss, loadMatches, onNavigate]);

  // Long-press handler for Go Live button
  const handleGoLivePress = () => {
    if (!validation?.isValid) return;

    setGoLivePressed(true);
    longPressTimer.current = window.setTimeout(() => {
      setShowConfirmDialog(true);
      setGoLivePressed(false);
    }, 1000); // 1 second long-press
  };

  const handleGoLiveRelease = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    setGoLivePressed(false);
  };

  const handleConfirmGoLive = async () => {
    const success = await confirmAndGoLive();
    if (success) {
      setShowConfirmDialog(false);
      // Update match status to LIVE
      const { useMatchStore } = await import('../store/matchStore');
      useMatchStore.getState().updateMatchStatus(matchId, 'LIVE');
      onNavigate('live-scoring');
    }
  };

  if (!data) {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--text-secondary)' }}>Loading team & toss...</p>
        </div>
      </div>
    );
  }

  const canGoLive = validation?.isValid && data.system.editable;
  const canEditToss = data.system.editable && 
                      data.teams.teamA.playingXI.length >= 6 && 
                      data.teams.teamB.playingXI.length >= 6;

  return (
    <div className="app">
      <div className="container" style={{ paddingBottom: '16px' }}>
        {/* Top Bar */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '4px' }}>
            Team & Toss
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: 0 }}>
            Confirm teams & toss before going live
          </p>
        </div>

        {/* Section A - Team Cards */}
        <div className="grid grid-2" style={{ marginBottom: '12px' }}>
          {/* Team A Card */}
          <div className="card" style={{ padding: '16px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Team A</h2>
            
            <div className="form-group">
              <label className="label">Team Name *</label>
              <input
                type="text"
                className="input"
                value={data.teams.teamA.name}
                onChange={(e) => updateTeamName('teamA', e.target.value)}
                placeholder="Enter team name"
                disabled={!data.system.editable}
              />
              {validation?.errors.teamAName && (
                <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '4px' }}>
                  {validation.errors.teamAName}
                </p>
              )}
            </div>

            <div style={{ marginBottom: '16px' }}>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Playing XI: {data.teams.teamA.playingXI.length} / 11
              </p>
              {validation?.errors.teamAPlayingXI && (
                <p style={{ color: 'var(--accent-danger)', fontSize: '12px' }}>
                  {validation.errors.teamAPlayingXI}
                </p>
              )}
            </div>

            <button
              className="button button-secondary"
              onClick={() => setShowPlayerModal('teamA')}
              disabled={!data.system.editable}
              style={{ width: '100%' }}
            >
              Add / Edit Players
            </button>
          </div>

          {/* Team B Card */}
          <div className="card" style={{ padding: '16px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Team B</h2>
            
            <div className="form-group">
              <label className="label">Team Name *</label>
              <input
                type="text"
                className="input"
                value={data.teams.teamB.name}
                onChange={(e) => updateTeamName('teamB', e.target.value)}
                placeholder="Enter team name"
                disabled={!data.system.editable}
              />
              {validation?.errors.teamBName && (
                <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '4px' }}>
                  {validation.errors.teamBName}
                </p>
              )}
            </div>

            <div style={{ marginBottom: '16px' }}>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                Playing XI: {data.teams.teamB.playingXI.length} / 11
              </p>
              {validation?.errors.teamBPlayingXI && (
                <p style={{ color: 'var(--accent-danger)', fontSize: '12px' }}>
                  {validation.errors.teamBPlayingXI}
                </p>
              )}
            </div>

            <button
              className="button button-secondary"
              onClick={() => setShowPlayerModal('teamB')}
              disabled={!data.system.editable}
              style={{ width: '100%' }}
            >
              Add / Edit Players
            </button>
          </div>
        </div>

        {/* Section B - Toss Selection */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Toss</h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: canEditToss ? 'pointer' : 'not-allowed' }}>
              <input
                type="radio"
                name="tossWinner"
                checked={data.toss.winnerTeamId === data.teams.teamA.id}
                onChange={() => setTossWinner(data.teams.teamA.id)}
                disabled={!canEditToss}
                style={{ width: '20px', height: '20px' }}
              />
              <span style={{ opacity: canEditToss ? 1 : 0.5 }}>
                {data.teams.teamA.name} wins toss
              </span>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: canEditToss ? 'pointer' : 'not-allowed' }}>
              <input
                type="radio"
                name="tossWinner"
                checked={data.toss.winnerTeamId === data.teams.teamB.id}
                onChange={() => setTossWinner(data.teams.teamB.id)}
                disabled={!canEditToss}
                style={{ width: '20px', height: '20px' }}
              />
              <span style={{ opacity: canEditToss ? 1 : 0.5 }}>
                {data.teams.teamB.name} wins toss
              </span>
            </label>
          </div>

          {validation?.errors.tossWinner && (
            <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '8px' }}>
              {validation.errors.tossWinner}
            </p>
          )}
        </div>

        {/* Section C - Bat/Bowl Decision */}
        {data.toss.winnerTeamId && (
          <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>
              {data.toss.winnerTeamId === data.teams.teamA.id ? data.teams.teamA.name : data.teams.teamB.name} decides to:
            </h2>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: canEditToss ? 'pointer' : 'not-allowed' }}>
                <input
                  type="radio"
                  name="tossDecision"
                  checked={data.toss.decision === 'BAT'}
                  onChange={() => setTossDecision('BAT')}
                  disabled={!canEditToss}
                  style={{ width: '20px', height: '20px' }}
                />
                <span style={{ opacity: canEditToss ? 1 : 0.5 }}>Bat First</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: canEditToss ? 'pointer' : 'not-allowed' }}>
                <input
                  type="radio"
                  name="tossDecision"
                  checked={data.toss.decision === 'BOWL'}
                  onChange={() => setTossDecision('BOWL')}
                  disabled={!canEditToss}
                  style={{ width: '20px', height: '20px' }}
                />
                <span style={{ opacity: canEditToss ? 1 : 0.5 }}>Bowl First</span>
              </label>
            </div>

            {validation?.errors.tossDecision && (
              <p style={{ color: 'var(--accent-danger)', fontSize: '12px', marginTop: '8px' }}>
                {validation.errors.tossDecision}
              </p>
            )}

            {/* Show derived teams */}
            {data.derived.battingFirstTeamId && (
              <div style={{
                marginTop: '16px',
                padding: '12px',
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderRadius: '8px',
              }}>
                <p style={{ fontSize: '14px', fontWeight: 600, marginBottom: '4px' }}>
                  {data.derived.battingFirstTeamId === data.teams.teamA.id ? data.teams.teamA.name : data.teams.teamB.name} will bat first
                </p>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {data.derived.bowlingFirstTeamId === data.teams.teamA.id ? data.teams.teamA.name : data.teams.teamB.name} will bowl first
                </p>
              </div>
            )}
          </div>
        )}

        {/* Pre-Match Validation Summary */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Validation Checklist</h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '18px' }}>
                {data.teams.teamA.name && data.teams.teamA.playingXI.length >= 6 ? '✅' : '❌'}
              </span>
              <span style={{ fontSize: '14px' }}>
                Team A Playing XI valid ({data.teams.teamA.playingXI.length} players)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '18px' }}>
                {data.teams.teamB.name && data.teams.teamB.playingXI.length >= 6 ? '✅' : '❌'}
              </span>
              <span style={{ fontSize: '14px' }}>
                Team B Playing XI valid ({data.teams.teamB.playingXI.length} players)
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '18px' }}>
                {data.toss.winnerTeamId ? '✅' : '❌'}
              </span>
              <span style={{ fontSize: '14px' }}>Toss winner selected</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '18px' }}>
                {data.toss.decision ? '✅' : '❌'}
              </span>
              <span style={{ fontSize: '14px' }}>Bat/Bowl decision selected</span>
            </div>
          </div>

          {validation?.warnings && validation.warnings.length > 0 && (
            <div style={{ marginTop: '12px', padding: '12px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '8px' }}>
              {validation.warnings.map((warning, idx) => (
                <p key={idx} style={{ fontSize: '12px', color: 'var(--accent-warning)', margin: '4px 0' }}>
                  ⚠️ {warning}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Confirm & Go Live Button */}
        <div className="card" style={{ marginBottom: '12px', padding: '16px' }}>
          <button
            className="button button-primary"
            disabled={!canGoLive}
            onMouseDown={handleGoLivePress}
            onMouseUp={handleGoLiveRelease}
            onMouseLeave={handleGoLiveRelease}
            onTouchStart={handleGoLivePress}
            onTouchEnd={handleGoLiveRelease}
            style={{
              width: '100%',
              fontSize: '18px',
              padding: '16px',
              opacity: goLivePressed ? 0.8 : 1,
              transition: 'opacity 0.2s',
            }}
          >
            {goLivePressed ? 'Hold to Confirm...' : 'Confirm & Go Live (Hold 1s)'}
          </button>
          {!canGoLive && (
            <p style={{ 
              color: 'var(--text-muted)', 
              fontSize: '12px', 
              marginTop: '12px',
              textAlign: 'center',
            }}>
              Complete all requirements to go live
            </p>
          )}
        </div>
      </div>

      {/* Player Selection Modal */}
      {showPlayerModal && (
        <PlayerSelectionModal
          teamName={showPlayerModal === 'teamA' ? data.teams.teamA.name : data.teams.teamB.name}
          players={showPlayerModal === 'teamA' ? data.teams.teamA.squad : data.teams.teamB.squad}
          playingXI={showPlayerModal === 'teamA' ? data.teams.teamA.playingXI : data.teams.teamB.playingXI}
          onAddPlayer={(player) => addPlayer(showPlayerModal, player)}
          onUpdatePlayer={(playerId, updates) => updatePlayer(showPlayerModal, playerId, updates)}
          onRemovePlayer={(playerId) => removePlayer(showPlayerModal, playerId)}
          onTogglePlayingXI={(playerId) => togglePlayingXI(showPlayerModal, playerId)}
          onClose={() => setShowPlayerModal(null)}
          editable={data.system.editable}
        />
      )}

      {/* Confirm Go Live Dialog */}
      {showConfirmDialog && (
        <>
          <div className="broadcast-overlay" onClick={() => setShowConfirmDialog(false)} />
          <div className="broadcast-popup">
            <h2 style={{ marginBottom: '16px', textAlign: 'center' }}>
              Confirm & Go Live?
            </h2>
            <p style={{ marginBottom: '24px', color: 'var(--text-secondary)', textAlign: 'center' }}>
              Once you go live, teams and toss cannot be changed without admin PIN. Are you sure?
            </p>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="button button-secondary"
                onClick={() => setShowConfirmDialog(false)}
                style={{ flex: 1 }}
              >
                Cancel
              </button>
              <button
                className="button button-primary"
                onClick={handleConfirmGoLive}
                style={{ flex: 1 }}
              >
                Confirm & Go Live
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
