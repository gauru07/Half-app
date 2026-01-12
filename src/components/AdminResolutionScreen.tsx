import { useState } from 'react';
import type { StoredMatch } from '../types/match';
import '../App.css';

interface AdminResolutionScreenProps {
  error: string;
  liveMatches: StoredMatch[];
  onResolve: () => void;
}

const ADMIN_PIN = 'ADMIN1234'; // TODO: Move to secure storage or environment variable

export default function AdminResolutionScreen({ error, liveMatches, onResolve }: AdminResolutionScreenProps) {
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isResolved, setIsResolved] = useState(false);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);

    if (pin === ADMIN_PIN) {
      setIsResolved(true);
      // Allow resolution
      // In production, this would trigger a repair process
      setTimeout(() => {
        onResolve();
      }, 1000);
    } else {
      setPinError('Invalid PIN');
      setPin('');
    }
  };

  return (
    <div className="app" style={{ 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 100%)',
    }}>
      <div className="card" style={{ 
        maxWidth: '600px', 
        width: '90%',
        padding: '48px',
      }}>
        <h2 style={{ 
          marginBottom: '24px', 
          textAlign: 'center',
          color: 'var(--accent-danger)',
          fontSize: '1.5rem',
        }}>
          ⚠️ Data Integrity Issue
        </h2>

        <div style={{
          padding: '16px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '8px',
          marginBottom: '24px',
          color: 'var(--accent-danger)',
        }}>
          <p style={{ marginBottom: '12px', fontWeight: 600 }}>
            {error}
          </p>
          <p style={{ fontSize: '14px', marginTop: '8px' }}>
            Found {liveMatches.length} LIVE match(es):
          </p>
          <ul style={{ marginTop: '8px', marginLeft: '20px', fontSize: '14px' }}>
            {liveMatches.map(match => (
              <li key={match.id}>
                Match ID: {match.id.substring(0, 8)}... (Status: {match.matchStatus})
              </li>
            ))}
          </ul>
        </div>

        {!isResolved ? (
          <div>
            <p style={{ 
              marginBottom: '24px', 
              color: 'var(--text-secondary)',
              textAlign: 'center',
            }}>
              Admin PIN required to resolve this issue.
            </p>

            <form onSubmit={handlePinSubmit}>
              <div className="form-group">
                <label className="label">Admin PIN</label>
                <input
                  type="password"
                  className="input"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value);
                    setPinError(null);
                  }}
                  placeholder="Enter admin PIN"
                  style={{
                    fontSize: '18px',
                    padding: '16px',
                    minHeight: '56px',
                    textAlign: 'center',
                    letterSpacing: '0.2em',
                  }}
                  autoFocus
                />
                {pinError && (
                  <p style={{ 
                    color: 'var(--accent-danger)', 
                    fontSize: '14px', 
                    marginTop: '8px' 
                  }}>
                    {pinError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="button button-primary"
                disabled={!pin.trim()}
                style={{
                  width: '100%',
                  fontSize: '18px',
                  padding: '16px',
                  minHeight: '56px',
                }}
              >
                Resolve Issue
              </button>
            </form>
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <p style={{ 
              color: 'var(--accent-success)', 
              fontSize: '18px',
              marginBottom: '16px',
            }}>
              ✓ Issue resolved. Redirecting...
            </p>
          </div>
        )}

        <div style={{
          marginTop: '32px',
          padding: '16px',
          background: 'rgba(0, 212, 255, 0.1)',
          border: '1px solid rgba(0, 212, 255, 0.3)',
          borderRadius: '8px',
          fontSize: '14px',
          color: 'var(--text-secondary)',
        }}>
          <strong>Note:</strong> This screen prevents app usage until the data integrity issue is resolved. 
          Contact support if you need assistance.
        </div>
      </div>
    </div>
  );
}
