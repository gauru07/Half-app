import { useState, useEffect } from 'react';
import type { WicketType } from '../types/ballEvent';
import type { Player } from '../types/teamToss';
import '../App.css';

interface WicketSelectionModalProps {
  // Input context (passed in, not fetched)
  currentStriker: { id: string; name: string };
  currentNonStriker: { id: string; name: string };
  currentBowler: { id: string; name: string };
  battingTeamPlayers: Player[];
  bowlingTeamPlayers: Player[];
  matchRules: {
    localRuleWicketAllowed: boolean;
  };
  readOnly?: boolean;
  onConfirm: (wicket: {
    type: WicketType;
    batterId: string;
    bowlerCredit: boolean;
    fielderId?: string;
    runsCompleted?: number;
    overthrowRuns?: number;
    withoutBallBowled?: boolean;
  }) => void;
  onCancel: () => void;
}

export default function WicketSelectionModal({
  currentStriker,
  currentNonStriker,
  currentBowler,
  battingTeamPlayers: _battingTeamPlayers, // Used for validation in handleConfirm
  bowlingTeamPlayers,
  matchRules,
  readOnly = false,
  onConfirm,
  onCancel,
}: WicketSelectionModalProps) {
  const [wicketType, setWicketType] = useState<WicketType | ''>('');
  const [outBatterId, setOutBatterId] = useState<string>(currentStriker.id);
  const [bowlerCredit, setBowlerCredit] = useState<boolean>(true);
  const [fielderId, setFielderId] = useState<string>('');
  const [runsCompleted, setRunsCompleted] = useState<number>(0);
  const [overthrowRuns, setOverthrowRuns] = useState<number>(0);
  const [withoutBallBowled, setWithoutBallBowled] = useState<boolean>(false);

  // Initialize out batter to striker on mount
  useEffect(() => {
    setOutBatterId(currentStriker.id);
  }, [currentStriker.id]);

  // Wicket types with default bowler credit
  const wicketTypes: { 
    value: WicketType; 
    label: string; 
    defaultBowlerCredit: boolean;
    requiresFielder: boolean;
    allowsOverthrow: boolean;
  }[] = [
    { value: 'BOWLED', label: 'Bowled', defaultBowlerCredit: true, requiresFielder: false, allowsOverthrow: false },
    { value: 'CAUGHT', label: 'Caught', defaultBowlerCredit: true, requiresFielder: true, allowsOverthrow: false },
    { value: 'LBW', label: 'LBW', defaultBowlerCredit: true, requiresFielder: false, allowsOverthrow: false },
    { value: 'RUN_OUT', label: 'Run Out', defaultBowlerCredit: false, requiresFielder: true, allowsOverthrow: true },
    { value: 'STUMPED', label: 'Stumped', defaultBowlerCredit: true, requiresFielder: true, allowsOverthrow: false },
    { value: 'HIT_WICKET', label: 'Hit Wicket', defaultBowlerCredit: true, requiresFielder: false, allowsOverthrow: false },
    { value: 'RETIRED_HURT', label: 'Retired Hurt', defaultBowlerCredit: false, requiresFielder: false, allowsOverthrow: false },
    { value: 'RETIRED_NOT_OUT', label: 'Retired Not Out', defaultBowlerCredit: false, requiresFielder: false, allowsOverthrow: false },
    { value: 'OUT_UMPIRE', label: 'Out - Umpire Decision', defaultBowlerCredit: false, requiresFielder: false, allowsOverthrow: false },
  ];

  // Filter wicket types based on match rules
  const availableWicketTypes = wicketTypes.filter(wt => 
    wt.value !== 'OUT_UMPIRE' || matchRules.localRuleWicketAllowed
  );

  // Auto-set bowler credit when wicket type changes
  useEffect(() => {
    if (wicketType) {
      const selectedType = wicketTypes.find(wt => wt.value === wicketType);
      if (selectedType) {
        setBowlerCredit(selectedType.defaultBowlerCredit);
      }
    }
  }, [wicketType]);

  // Reset fielder and withoutBallBowled when wicket type changes
  useEffect(() => {
    if (wicketType) {
      const selectedType = wicketTypes.find(wt => wt.value === wicketType);
      if (!selectedType?.requiresFielder) {
        setFielderId('');
      }
      if (wicketType !== 'RUN_OUT') {
        setWithoutBallBowled(false);
      }
    }
  }, [wicketType]);

  const selectedWicketType = wicketTypes.find(wt => wt.value === wicketType);
  const requiresFielder = selectedWicketType?.requiresFielder || false;
  const allowsOverthrow = selectedWicketType?.allowsOverthrow || false;

  const handleConfirm = () => {
    if (!wicketType || !outBatterId) return;
    // Fielder selection is optional - removed validation requirement
    
    // Validate that selected batter is in batting team (striker or non-striker)
    const isValidBatter = outBatterId === currentStriker.id || outBatterId === currentNonStriker.id;
    if (!isValidBatter) {
      console.error('Invalid batter selected - must be striker or non-striker');
      return;
    }
    
    // Additional validation: ensure batter is in batting team players list
    const isInBattingTeam = _battingTeamPlayers.some(p => p.id === outBatterId);
    if (!isInBattingTeam) {
      console.error('Selected batter is not in batting team');
      return;
    }

    onConfirm({
      type: wicketType,
      batterId: outBatterId,
      bowlerCredit,
      fielderId: fielderId || undefined, // Optional - include if selected
      runsCompleted: wicketType === 'RUN_OUT' ? runsCompleted : undefined,
      overthrowRuns: allowsOverthrow ? overthrowRuns : undefined,
      withoutBallBowled: wicketType === 'RUN_OUT' ? withoutBallBowled : undefined,
    });
  };

  const canConfirm = wicketType && outBatterId; // Fielder is optional

  return (
    <>
      <div className="broadcast-overlay" onClick={readOnly ? undefined : onCancel} />
      <div className="broadcast-popup" style={{ maxWidth: '500px' }}>
        <h2 style={{ marginBottom: '16px' }}>Select Wicket</h2>

        {/* Wicket Type Selection */}
        <div className="form-group">
          <label className="label">Wicket Type *</label>
          <select
            className="input"
            value={wicketType}
            onChange={(e) => setWicketType(e.target.value as WicketType)}
            disabled={readOnly}
          >
            <option value="">Select wicket type</option>
            {availableWicketTypes.map(wt => (
              <option key={wt.value} value={wt.value}>
                {wt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Batter Out Selection */}
        <div className="form-group">
          <label className="label">Batter Out *</label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: readOnly ? 'default' : 'pointer' }}>
              <input
                type="radio"
                name="outBatter"
                checked={outBatterId === currentStriker.id}
                onChange={() => !readOnly && setOutBatterId(currentStriker.id)}
                disabled={readOnly}
                style={{ width: '20px', height: '20px' }}
              />
              <span style={{ opacity: readOnly ? 0.6 : 1 }}>
                {currentStriker.name} (Striker)
              </span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: readOnly ? 'default' : 'pointer' }}>
              <input
                type="radio"
                name="outBatter"
                checked={outBatterId === currentNonStriker.id}
                onChange={() => !readOnly && setOutBatterId(currentNonStriker.id)}
                disabled={readOnly}
                style={{ width: '20px', height: '20px' }}
              />
              <span style={{ opacity: readOnly ? 0.6 : 1 }}>
                {currentNonStriker.name} (Non-Striker)
              </span>
            </label>
          </div>
        </div>

        {/* Bowler Credit */}
        {wicketType && (
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: readOnly || !selectedWicketType?.defaultBowlerCredit ? 'default' : 'pointer' }}>
              <input
                type="checkbox"
                checked={bowlerCredit}
                onChange={(e) => {
                  if (!readOnly && selectedWicketType?.defaultBowlerCredit) {
                    setBowlerCredit(e.target.checked);
                  }
                }}
                disabled={readOnly || !selectedWicketType?.defaultBowlerCredit}
                style={{ width: '20px', height: '20px' }}
              />
              <span style={{ opacity: readOnly ? 0.6 : 1 }}>
                Bowler Credit ({currentBowler.name})
              </span>
            </label>
            {selectedWicketType?.defaultBowlerCredit ? (
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Bowler gets credit for this wicket (can be overridden)
              </p>
            ) : (
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                This wicket type does not give bowler credit (cannot be changed)
              </p>
            )}
          </div>
        )}

        {/* Fielder Selection (Optional) */}
        {requiresFielder && wicketType && (
          <div className="form-group">
            <label className="label">Fielder (Optional)</label>
            <select
              className="input"
              value={fielderId}
              onChange={(e) => !readOnly && setFielderId(e.target.value)}
              disabled={readOnly}
            >
              <option value="">Select fielder</option>
              {bowlingTeamPlayers
                .filter(p => {
                  // For run-out, bowler can be fielder
                  if (wicketType === 'RUN_OUT') return true;
                  // For caught and stumped, bowler cannot be fielder
                  return p.id !== currentBowler.id;
                })
                .map(player => (
                  <option key={player.id} value={player.id}>
                    {player.name} {player.id === currentBowler.id ? '(Bowler)' : ''}
                  </option>
                ))}
            </select>
            {wicketType === 'RUN_OUT' && (
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Bowler can be fielder for run-out
              </p>
            )}
            {wicketType !== 'RUN_OUT' && (
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Fielder must be from bowling team (not the bowler)
              </p>
            )}
          </div>
        )}

        {/* Run Out Without Ball Bowled */}
        {wicketType === 'RUN_OUT' && (
          <div className="form-group">
            <div style={{
              padding: '12px',
              background: 'rgba(245, 158, 11, 0.1)',
              border: `1px solid ${withoutBallBowled ? 'rgba(245, 158, 11, 0.5)' : 'rgba(245, 158, 11, 0.2)'}`,
              borderRadius: '8px',
            }}>
              <label style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '12px', 
                cursor: readOnly ? 'default' : 'pointer',
                marginBottom: '8px',
              }}>
                <input
                  type="checkbox"
                  checked={withoutBallBowled}
                  onChange={(e) => !readOnly && setWithoutBallBowled(e.target.checked)}
                  disabled={readOnly}
                  style={{ 
                    width: '20px', 
                    height: '20px',
                    cursor: readOnly ? 'default' : 'pointer',
                  }}
                />
                <span style={{ 
                  opacity: readOnly ? 0.6 : 1,
                  fontWeight: 600,
                  fontSize: '14px',
                }}>
                  Run out without ball bowled
                </span>
              </label>
              <p style={{ 
                fontSize: '12px', 
                color: 'var(--text-muted)', 
                marginLeft: '32px',
                marginTop: '4px',
              }}>
                Check if run out occurred without a ball being bowled (e.g., backing up too far)
              </p>
            </div>
          </div>
        )}

        {/* Runs Completed (Run Out) */}
        {wicketType === 'RUN_OUT' && !withoutBallBowled && (
          <div className="form-group">
            <label className="label">Runs Completed</label>
            <input
              type="number"
              className="input"
              value={runsCompleted}
              onChange={(e) => !readOnly && setRunsCompleted(parseInt(e.target.value) || 0)}
              min="0"
              max="6"
              disabled={readOnly}
            />
          </div>
        )}

        {/* Overthrow Runs (Run Out) */}
        {allowsOverthrow && wicketType && (
          <div className="form-group">
            <label className="label">Overthrow Runs</label>
            <input
              type="number"
              className="input"
              value={overthrowRuns}
              onChange={(e) => !readOnly && setOverthrowRuns(parseInt(e.target.value) || 0)}
              min="0"
              disabled={readOnly}
            />
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Additional runs scored after wicket
            </p>
          </div>
        )}

        {/* Validation Summary */}
        {wicketType && (
          <div style={{
            padding: '12px',
            background: canConfirm ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
            border: `1px solid ${canConfirm ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            borderRadius: '8px',
            marginBottom: '16px',
          }}>
            <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '8px' }}>
              Validation Checklist:
            </div>
            <div style={{ fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div>
                {wicketType ? '✅' : '❌'} Wicket type selected
              </div>
              <div>
                {outBatterId ? '✅' : '❌'} Batter selected
              </div>
              {requiresFielder && (
                <div>
                  {fielderId ? '✅' : '⚪'} Fielder {fielderId ? 'selected' : '(optional)'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            className="button button-secondary"
            onClick={onCancel}
            style={{ flex: 1 }}
          >
            Cancel
          </button>
          <button
            className="button button-primary"
            onClick={handleConfirm}
            disabled={!canConfirm || readOnly}
            style={{ flex: 1 }}
          >
            Confirm Wicket
          </button>
        </div>

        {readOnly && (
          <p style={{ 
            fontSize: '12px', 
            color: 'var(--text-muted)', 
            textAlign: 'center', 
            marginTop: '12px' 
          }}>
            Read-only mode: Cannot confirm wicket
          </p>
        )}
      </div>
    </>
  );
}
