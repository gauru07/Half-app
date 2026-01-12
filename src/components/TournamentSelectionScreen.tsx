/**
 * Tournament Selection Screen
 * Screen between Login and Home Dashboard
 * Shows: Create Tournament, Continue Tournament, Completed Tournament
 */

import { useEffect, useState } from 'react';
import '../App.css';

interface Tournament {
  id: string;
  name: string;
  description?: string;
  startDateUTC: string;
  endDateUTC: string;
  createdAtUTC: string;
  lastModifiedUTC: string;
}

interface TournamentSelectionScreenProps {
  onSelectTournament: (tournamentId: string) => void;
}

export default function TournamentSelectionScreen({ 
  onSelectTournament
}: TournamentSelectionScreenProps) {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTournamentName, setNewTournamentName] = useState('');
  const [newTournamentDescription, setNewTournamentDescription] = useState('');

  useEffect(() => {
    loadTournaments();
  }, []);

  const loadTournaments = () => {
    try {
      const stored = localStorage.getItem('creasecast_tournaments');
      if (stored) {
        const data = JSON.parse(stored);
        setTournaments(data.tournaments || []);
      }
    } catch (error) {
      console.error('Error loading tournaments:', error);
      setTournaments([]);
    }
  };

  const handleCreateTournament = () => {
    if (!newTournamentName.trim()) {
      alert('Please enter a tournament name');
      return;
    }

    const newTournament: Tournament = {
      id: `tournament_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: newTournamentName.trim(),
      description: newTournamentDescription.trim() || undefined,
      startDateUTC: new Date().toISOString(),
      endDateUTC: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
      createdAtUTC: new Date().toISOString(),
      lastModifiedUTC: new Date().toISOString(),
    };

    try {
      const stored = localStorage.getItem('creasecast_tournaments');
      const data = stored ? JSON.parse(stored) : { tournaments: [] };
      data.tournaments = [...(data.tournaments || []), newTournament];
      data.lastActiveTournamentId = newTournament.id;
      localStorage.setItem('creasecast_tournaments', JSON.stringify(data));
      
      // Redirect to tournament page after creation
      onSelectTournament(newTournament.id);
    } catch (error) {
      console.error('Error creating tournament:', error);
      alert('Failed to create tournament. Please try again.');
    }
  };

  const activeTournaments = tournaments.filter(t => {
    const endDate = new Date(t.endDateUTC);
    return endDate > new Date();
  });

  const completedTournaments = tournaments.filter(t => {
    const endDate = new Date(t.endDateUTC);
    return endDate <= new Date();
  });

  return (
    <div className="app" style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 100%)',
      padding: '20px',
    }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <h1 style={{ 
            fontSize: '2.5rem', 
            fontWeight: 700, 
            marginBottom: '8px',
            color: 'var(--accent-primary)',
          }}>
            CreaseCast
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>
            Select or Create a Tournament
          </p>
        </div>

        {/* Create Tournament Section */}
        <div className="card" style={{ marginBottom: '32px', padding: '24px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '16px' }}>
            1️⃣ Create Tournament
          </h2>
          
          {!showCreateForm ? (
            <button
              className="button button-primary"
              onClick={() => setShowCreateForm(true)}
              style={{ width: '100%', maxWidth: '400px', fontSize: '1.1rem', padding: '16px' }}
            >
              ➕ Create New Tournament
            </button>
          ) : (
            <div>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="label">Tournament Name *</label>
                <input
                  type="text"
                  className="input"
                  value={newTournamentName}
                  onChange={(e) => setNewTournamentName(e.target.value)}
                  placeholder="Enter tournament name"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      handleCreateTournament();
                    }
                  }}
                />
              </div>
              <div className="form-group" style={{ marginBottom: '16px' }}>
                <label className="label">Description (Optional)</label>
                <textarea
                  className="input"
                  value={newTournamentDescription}
                  onChange={(e) => setNewTournamentDescription(e.target.value)}
                  placeholder="Enter tournament description"
                  rows={3}
                  style={{ resize: 'vertical' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  className="button button-primary"
                  onClick={handleCreateTournament}
                  disabled={!newTournamentName.trim()}
                  style={{ flex: 1 }}
                >
                  Create Tournament
                </button>
                <button
                  className="button button-secondary"
                  onClick={() => {
                    setShowCreateForm(false);
                    setNewTournamentName('');
                    setNewTournamentDescription('');
                  }}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Continue Tournament Section */}
        <div className="card" style={{ marginBottom: '32px', padding: '24px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '16px' }}>
            2️⃣ Continue Tournament ({activeTournaments.length})
          </h2>
          
          {activeTournaments.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '24px' }}>
              No active tournaments. Create one to get started.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
              {activeTournaments.map(tournament => (
                <div
                  key={tournament.id}
                  className="card"
                  style={{
                    padding: '20px',
                    cursor: 'pointer',
                    border: '2px solid var(--border-color)',
                    transition: 'all 0.2s',
                  }}
                  onClick={() => onSelectTournament(tournament.id)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--accent-primary)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '8px' }}>
                    {tournament.name}
                  </h3>
                  {tournament.description && (
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      {tournament.description}
                    </p>
                  )}
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    <div>Start: {new Date(tournament.startDateUTC).toLocaleDateString()}</div>
                    <div>End: {new Date(tournament.endDateUTC).toLocaleDateString()}</div>
                  </div>
                  <div style={{ marginTop: '12px', textAlign: 'right' }}>
                    <span style={{ 
                      color: 'var(--accent-primary)', 
                      fontSize: '0.9rem',
                      fontWeight: 600,
                    }}>
                      Continue →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Completed Tournament Section */}
        <div className="card" style={{ marginBottom: '32px', padding: '24px' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '16px' }}>
            3️⃣ Completed Tournaments ({completedTournaments.length})
          </h2>
          
          {completedTournaments.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '24px' }}>
              No completed tournaments yet.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
              {completedTournaments.map(tournament => (
                <div
                  key={tournament.id}
                  className="card"
                  style={{
                    padding: '20px',
                    opacity: 0.7,
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '8px' }}>
                    {tournament.name}
                  </h3>
                  {tournament.description && (
                    <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                      {tournament.description}
                    </p>
                  )}
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    <div>Ended: {new Date(tournament.endDateUTC).toLocaleDateString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
