import { useEffect, useState } from 'react';
import { useAccessStore } from './store/accessStore';
import LoginScreen from './components/LoginScreen';
import SplashScreen from './components/SplashScreen';
import AdminResolutionScreen from './components/AdminResolutionScreen';
import HomeDashboard from './components/HomeDashboard';
import MatchSetup from './components/MatchSetup';
import TeamToss from './components/TeamToss';
import LiveScoring from './components/LiveScoring';
import type { StoredMatch } from './types/match';
import './App.css';

type AppScreen = 'login' | 'splash' | 'admin-resolution' | 'home-dashboard' | 'match-setup' | 'team-toss' | 'live-scoring' | 'completed-matches' | 'settings';

interface NavigationData {
  liveMatch?: StoredMatch | null;
  lastActiveMatch?: StoredMatch | null;
  matches?: StoredMatch[];
  accessExpired?: boolean;
  error?: string;
  liveMatches?: StoredMatch[];
  currentMatchId?: string;
  matchId?: string;
}

function App() {
  const { initialize } = useAccessStore();
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('splash');
  const [navData, setNavData] = useState<NavigationData>({});

  // Initialize access state on mount
  useEffect(() => {
    initialize();
  }, [initialize]);

  const handleSplashNavigate = (
    screen: 'login' | 'admin-resolution' | 'home-dashboard', 
    data?: NavigationData
  ) => {
    setNavData(data || {});
    setCurrentScreen(screen);
  };

  const handleLoginSuccess = () => {
    setCurrentScreen('splash');
  };

  const handleAdminResolve = () => {
    // After admin resolution, try to continue
    // In production, this would trigger a repair process
    setCurrentScreen('home-dashboard');
  };

  // Show splash screen first (it will decide routing)
  if (currentScreen === 'splash') {
    return <SplashScreen onNavigate={handleSplashNavigate} />;
  }

  // Show login screen
  if (currentScreen === 'login') {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  // Show admin resolution screen
  if (currentScreen === 'admin-resolution') {
    return (
      <AdminResolutionScreen
        error={navData.error || 'Unknown integrity issue'}
        liveMatches={navData.liveMatches || []}
        onResolve={handleAdminResolve}
      />
    );
  }

  // Show home dashboard
  if (currentScreen === 'home-dashboard') {
    return (
      <HomeDashboard
        onNavigate={(screen, matchId) => {
          console.log('🏠 HomeDashboard navigation called:', { screen, matchId });
          console.log('🏠 Current screen:', currentScreen);
          console.log('🏠 Navigation data:', navData);
          
          if (screen === 'match-setup' && matchId) {
            console.log('✅ Navigating to match-setup with matchId:', matchId);
            const newNavData = { ...navData, currentMatchId: matchId, matchId: matchId };
            setNavData(newNavData);
            setCurrentScreen('match-setup');
            console.log('✅ Screen set to match-setup');
          } else if (screen === 'live-scoring' && matchId) {
            console.log('✅ Navigating to live-scoring with matchId:', matchId);
            const newNavData = { ...navData, currentMatchId: matchId, matchId: matchId };
            setNavData(newNavData);
            setCurrentScreen('live-scoring');
            console.log('✅ Screen set to live-scoring');
          } else {
            console.log('⚠️ Navigation without matchId or different screen:', screen);
            setCurrentScreen(screen as AppScreen);
          }
        }}
        initialData={navData}
      />
    );
  }

  // Show match setup
  if (currentScreen === 'match-setup') {
    // Try multiple sources for matchId
    const matchId = (navData as any).currentMatchId || (navData as any).matchId || 
                    (() => {
                      // Check sessionStorage for forced navigation
                      try {
                        const forced = sessionStorage.getItem('creasecast_force_navigate');
                        if (forced) {
                          const data = JSON.parse(forced);
                          sessionStorage.removeItem('creasecast_force_navigate');
                          return data.matchId;
                        }
                      } catch (e) {}
                      // Check last active match
                      try {
                        const lastActive = localStorage.getItem('creasecast_lastActiveMatchId');
                        if (lastActive) {
                          const storage = JSON.parse(localStorage.getItem('creasecast_matches') || '[]');
                          const match = storage.find((m: any) => m.id === lastActive && m.matchStatus === 'DRAFT');
                          if (match) return lastActive;
                        }
                      } catch (e) {}
                      return null;
                    })();
    
    console.log('Match Setup screen - matchId:', matchId);
    console.log('Navigation data:', navData);
    
    if (!matchId) {
      console.warn('⚠️ No matchId found, redirecting to home');
      console.warn('💡 Try: creasecastTest.createTestMatch() then click "Continue Match"');
      setCurrentScreen('home-dashboard');
      return null;
    }
    
    return (
      <MatchSetup
        matchId={matchId}
        onNavigate={(screen) => {
          console.log('MatchSetup navigation:', screen);
          if (screen === 'home-dashboard') {
            setCurrentScreen('home-dashboard');
          } else if (screen === 'team-toss') {
            setNavData({ ...navData, currentMatchId: matchId });
            setCurrentScreen('team-toss');
          }
        }}
      />
    );
  }

  // Show team & toss
  if (currentScreen === 'team-toss') {
    const matchId = (navData as any).currentMatchId || (navData as any).matchId;
    if (!matchId) {
      setCurrentScreen('home-dashboard');
      return null;
    }
    return (
      <TeamToss
        matchId={matchId}
        onNavigate={(screen) => {
          if (screen === 'home-dashboard') {
            setCurrentScreen('home-dashboard');
          } else if (screen === 'live-scoring') {
            setCurrentScreen('live-scoring');
          }
        }}
      />
    );
  }

  // Show live scoring
  if (currentScreen === 'live-scoring') {
    const matchId = (navData as any).currentMatchId || (navData as any).matchId;
    if (!matchId) {
      setCurrentScreen('home-dashboard');
      return null;
    }
    return (
      <LiveScoring
        matchId={matchId}
        onNavigate={(screen) => {
          if (screen === 'home-dashboard') {
            setCurrentScreen('home-dashboard');
          }
        }}
      />
    );
  }

  // Placeholder for other screens
  return (
    <div className="app" style={{ 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 100%)',
    }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ 
          fontSize: '3rem', 
          fontWeight: 700, 
          marginBottom: '24px',
          color: 'var(--accent-primary)',
        }}>
          CreaseCast
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.2rem' }}>
          Screen: {currentScreen}
        </p>
      </div>
    </div>
  );
}

export default App;
