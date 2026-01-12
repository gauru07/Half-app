import { useState } from 'react';
import type { Player, PlayerRole } from '../types/teamToss';
import '../App.css';

interface PlayerSelectionModalProps {
  teamName: string;
  players: Player[];
  playingXI: string[];
  onAddPlayer: (player: Player) => void;
  onUpdatePlayer: (playerId: string, updates: Partial<Player>) => void;
  onRemovePlayer: (playerId: string) => void;
  onTogglePlayingXI: (playerId: string) => void;
  onSelectPlayer?: (playerId: string) => void;
  onClose: () => void;
  editable: boolean;
}

export default function PlayerSelectionModal({
  teamName,
  players,
  playingXI,
  onAddPlayer,
  onUpdatePlayer,
  onRemovePlayer,
  onTogglePlayingXI,
  onClose,
  editable,
  onSelectPlayer,
}: PlayerSelectionModalProps) {
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerJersey, setNewPlayerJersey] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole | ''>('');
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);

  const handleAddPlayer = () => {
    if (!newPlayerName.trim()) return;

    const player: Player = {
      id: `player_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      name: newPlayerName.trim(),
      jerseyNumber: newPlayerJersey ? parseInt(newPlayerJersey) : undefined,
      role: newPlayerRole || undefined,
    };

    onAddPlayer(player);
    setNewPlayerName('');
    setNewPlayerJersey('');
    setNewPlayerRole('');
  };

  const handleUpdatePlayer = (playerId: string, updates: Partial<Player>) => {
    onUpdatePlayer(playerId, updates);
    setEditingPlayerId(null);
  };

  return (
    <>
      <div className="broadcast-overlay" onClick={onClose} />
      <div className="broadcast-popup" style={{ maxWidth: '600px', maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2>{teamName} - Players</h2>
          <button className="button button-secondary" onClick={onClose}>
            Close
          </button>
        </div>

        {/* Add New Player */}
        {editable && (
          <div className="card" style={{ marginBottom: '16px', padding: '16px' }}>
            <h3 style={{ fontSize: '16px', marginBottom: '12px' }}>Add New Player</h3>
            <div className="form-group">
              <label className="label">Player Name *</label>
              <input
                type="text"
                className="input"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Enter player name"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleAddPlayer();
                  }
                }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
              <div className="form-group">
                <label className="label">Jersey Number</label>
                <input
                  type="number"
                  className="input"
                  value={newPlayerJersey}
                  onChange={(e) => setNewPlayerJersey(e.target.value)}
                  placeholder="Optional"
                  min="1"
                />
              </div>
              <div className="form-group">
                <label className="label">Role</label>
                <select
                  className="input"
                  value={newPlayerRole}
                  onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole | '')}
                >
                  <option value="">Optional</option>
                  <option value="BAT">Batsman</option>
                  <option value="BOWL">Bowler</option>
                  <option value="AR">All-Rounder</option>
                  <option value="WK">Wicket-Keeper</option>
                </select>
              </div>
            </div>
            <button
              className="button button-primary"
              onClick={handleAddPlayer}
              disabled={!newPlayerName.trim()}
              style={{ width: '100%' }}
            >
              Add Player
            </button>
          </div>
        )}

        {/* Players List */}
        <div>
          <h3 style={{ fontSize: '16px', marginBottom: '12px' }}>
            Squad ({players.length} players)
          </h3>
          {players.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px' }}>
              No players added yet
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {players.map((player) => {
                const isInPlayingXI = playingXI.includes(player.id);
                const isEditing = editingPlayerId === player.id;

                return (
                  <div
                    key={player.id}
                    className="card"
                    style={{
                      padding: '12px',
                      marginBottom: 0,
                      background: isInPlayingXI ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                      border: isInPlayingXI ? '1px solid rgba(16, 185, 129, 0.3)' : undefined,
                    }}
                  >
                    {isEditing ? (
                      <div>
                        <input
                          type="text"
                          className="input"
                          defaultValue={player.name}
                          onBlur={(e) => {
                            if (e.target.value.trim() && e.target.value !== player.name) {
                              handleUpdatePlayer(player.id, { name: e.target.value.trim() });
                            } else {
                              setEditingPlayerId(null);
                            }
                          }}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.currentTarget.blur();
                            }
                          }}
                          autoFocus
                          style={{ marginBottom: '8px' }}
                        />
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            className="button button-secondary"
                            onClick={() => setEditingPlayerId(null)}
                            style={{ flex: 1, fontSize: '14px', padding: '8px' }}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong>{player.name}</strong>
                            {isInPlayingXI && (
                              <span style={{
                                fontSize: '11px',
                                padding: '2px 6px',
                                background: 'var(--accent-success)',
                                color: 'var(--bg-primary)',
                                borderRadius: '4px',
                                fontWeight: 600,
                              }}>
                                XI
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                            {player.jerseyNumber && `#${player.jerseyNumber}`}
                            {player.jerseyNumber && player.role && ' • '}
                            {player.role}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          {onSelectPlayer ? (
                            <button
                              className="button button-primary"
                              onClick={() => onSelectPlayer(player.id)}
                              style={{ fontSize: '14px', padding: '8px 12px' }}
                            >
                              Select
                            </button>
                          ) : editable ? (
                            <>
                              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                                <input
                                  type="checkbox"
                                  checked={isInPlayingXI}
                                  onChange={() => onTogglePlayingXI(player.id)}
                                  style={{ width: '20px', height: '20px' }}
                                />
                              </label>
                              <button
                                className="button button-secondary"
                                onClick={() => setEditingPlayerId(player.id)}
                                style={{ fontSize: '14px', padding: '8px 12px' }}
                              >
                                Edit
                              </button>
                              <button
                                className="button button-secondary"
                                onClick={() => onRemovePlayer(player.id)}
                                style={{ fontSize: '14px', padding: '8px 12px' }}
                              >
                                Remove
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
