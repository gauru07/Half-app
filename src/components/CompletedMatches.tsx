import type { StoredMatch } from '../types/match';
import { exportMatchAsText } from '../utils/matchCleanup';
import '../App.css';

interface CompletedMatchesProps {
  matches: StoredMatch[];
  onClose: () => void;
}

export default function CompletedMatches({ matches, onClose }: CompletedMatchesProps) {
  const handleExport = (match: StoredMatch) => {
    const exportText = exportMatchAsText(match);
    
    // Create download link
    const blob = new Blob([exportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `match_${match.id}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportAll = () => {
    const exportText = matches.map(m => exportMatchAsText(m)).join('\n\n==========\n\n');
    
    const blob = new Blob([exportText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `all_matches_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div 
        className="broadcast-overlay" 
        onClick={onClose}
      />
      <div 
        className="broadcast-popup"
        style={{ maxWidth: '800px', maxHeight: '90vh', overflow: 'auto' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2>Completed Matches</h2>
          <button
            className="button button-secondary"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {matches.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '32px' }}>
            No completed matches found.
          </p>
        ) : (
          <>
            {matches.length > 1 && (
              <div style={{ marginBottom: '16px', textAlign: 'right' }}>
                <button
                  className="button button-primary"
                  onClick={handleExportAll}
                >
                  Export All ({matches.length})
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {matches.map(match => (
                <div
                  key={match.id}
                  className="card"
                  style={{ 
                    padding: '16px',
                    marginBottom: 0,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontWeight: 600, marginBottom: '4px' }}>
                        Match ID: {match.id.substring(0, 12)}...
                      </p>
                      <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                        Status: {match.matchStatus}
                      </p>
                      <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Created: {new Date(match.createdAtUTC).toLocaleString()}
                      </p>
                    </div>
                    <button
                      className="button button-secondary"
                      onClick={() => handleExport(match)}
                    >
                      Export
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
