import { useEffect, useState } from 'react';
import { loadAccessState } from '../utils/accessStorage';
import { getMatchStorageState, saveMatches } from '../utils/matchStorage';
import { performMatchCleanup, exportMatchesAsText } from '../utils/matchCleanup';
import { checkMatchIntegrity } from '../utils/matchIntegrity';
import type { StoredMatch } from '../types/match';
import '../App.css';

interface SplashScreenProps {
  onNavigate: (screen: 'login' | 'admin-resolution' | 'home-dashboard', data?: any) => void;
}

export default function SplashScreen({ onNavigate }: SplashScreenProps) {
  const [status, setStatus] = useState<string>('Initializing...');
  const [cleanupCount, setCleanupCount] = useState(0);

  useEffect(() => {
    performSplashLogic();
  }, []);

  const performSplashLogic = async () => {
    try {
      // Step 1: Load all data from local storage
      setStatus('Loading app state...');
      await new Promise(resolve => setTimeout(resolve, 100)); // Small delay for UI

      const accessState = loadAccessState();
      const matchStorage = getMatchStorageState();
      const matches = matchStorage.matches;

      // Step 2: Access State Validation (First Gate)
      setStatus('Validating access...');
      await new Promise(resolve => setTimeout(resolve, 100));

      if (!accessState) {
        // No access state → Navigate to Login
        setStatus('Access required...');
        await new Promise(resolve => setTimeout(resolve, 300));
        onNavigate('login');
        return;
      }

      // Recalculate expiry (do NOT modify stored expiry date)
      const currentDateUTC = new Date();
      const expiryDateUTC = new Date(accessState.expiryDateUTC);
      const isExpired = currentDateUTC > expiryDateUTC;

      // Step 3: Match Auto-Cleanup (Mandatory)
      setStatus('Checking for expired matches...');
      await new Promise(resolve => setTimeout(resolve, 100));

      const cleanupResult = performMatchCleanup(matches);
      
      if (cleanupResult.deletedCount > 0) {
        setCleanupCount(cleanupResult.deletedCount);
        setStatus(`Cleaning up ${cleanupResult.deletedCount} expired match(es)...`);
        
        // Export matches before deletion (for backup)
        const exportText = exportMatchesAsText(cleanupResult.matchesToDelete);
        console.log('Exported matches before deletion:', exportText);
        // In production, you might want to save this to a file or send to server
        
        // Delete matches locally
        saveMatches(cleanupResult.matchesToKeep);
        
        // TODO: Delete from Firebase if exists
        // await deleteMatchesFromFirebase(cleanupResult.matchesToDelete.map(m => m.id));
        
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Update matches list after cleanup
      const remainingMatches = cleanupResult.matchesToKeep;

      // Step 4: Match State Integrity Check (Critical)
      setStatus('Verifying data integrity...');
      await new Promise(resolve => setTimeout(resolve, 100));

      const integrityCheck = checkMatchIntegrity(remainingMatches);

      if (!integrityCheck.isValid) {
        // Invalid state → Lock app and show admin resolution
        setStatus('Data integrity issue detected...');
        await new Promise(resolve => setTimeout(resolve, 500));
        onNavigate('admin-resolution', {
          error: integrityCheck.error,
          liveMatches: integrityCheck.liveMatches,
        });
        return;
      }

      // Step 5: Restore Last Active Match (Prep Only)
      setStatus('Restoring session...');
      await new Promise(resolve => setTimeout(resolve, 100));

      let lastActiveMatch: StoredMatch | null = null;
      if (matchStorage.lastActiveMatchId) {
        lastActiveMatch = remainingMatches.find(
          m => m.id === matchStorage.lastActiveMatchId &&
               (m.matchStatus === 'LIVE' || m.matchStatus === 'DRAFT')
        ) || null;
      }

      // Step 6: Routing Decision (Final)
      setStatus('Preparing dashboard...');
      await new Promise(resolve => setTimeout(resolve, 200));

      // Decision tree:
      // - If access expired but exists → still allow (read-only mode handled elsewhere)
      // - If integrity error → already handled above
      // - Otherwise → Home Dashboard

      const liveMatch = integrityCheck.liveMatches[0] || null;

      // Navigate to Home Dashboard
      onNavigate('home-dashboard', {
        liveMatch,
        lastActiveMatch,
        matches: remainingMatches,
        accessExpired: isExpired,
      });

    } catch (error: any) {
      console.error('Splash screen error:', error);
      setStatus('Error during initialization...');
      
      // On error, try to recover
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Check if we have access state
      const accessState = loadAccessState();
      if (!accessState) {
        onNavigate('login');
      } else {
        // Try to continue despite error
        onNavigate('home-dashboard', {
          error: error.message || 'Initialization error',
        });
      }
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
      <div style={{ textAlign: 'center' }}>
        {/* Logo */}
        <h1 style={{ 
          fontSize: '2rem', 
          fontWeight: 700, 
          marginBottom: '16px',
          background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>
          CreaseCast
        </h1>
        
        {/* Status Text */}
        <div style={{
          fontSize: '14px',
          color: 'var(--text-secondary)',
          marginBottom: '24px',
          minHeight: '20px',
        }}>
          {status}
        </div>

        {/* Loading Indicator */}
        <div style={{
          width: '40px',
          height: '40px',
          margin: '0 auto',
          border: '3px solid var(--border-color)',
          borderTop: '3px solid var(--accent-primary)',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }} />

        {/* Cleanup Info */}
        {cleanupCount > 0 && (
          <div style={{
            marginTop: '24px',
            padding: '12px 16px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            borderRadius: '8px',
            color: 'var(--accent-warning)',
            fontSize: '14px',
          }}>
            Cleaned up {cleanupCount} expired match(es)
          </div>
        )}

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
}
