import { useState, useEffect } from 'react';
import { useAccessStore } from '../store/accessStore';
import MultiDeviceWarning from './MultiDeviceWarning';
import '../App.css';

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const { 
    login, 
    isLoading, 
    error, 
    accessLevel,
    multiDeviceWarning,
    confirmMultiDevice,
    cancelMultiDevice,
  } = useAccessStore();
  
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Clear errors when inputs change
  useEffect(() => {
    if (localError) setLocalError(null);
  }, [username, password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    // Validate inputs (trim only leading/trailing spaces for username)
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setLocalError('Username is required');
      return;
    }

    if (!password.trim()) {
      setLocalError('Password is required');
      return;
    }

    // Attempt login
    const success = await login(trimmedUsername, password);

    if (success) {
      // Check access level
      if (accessLevel === 'readonly') {
        // Access expired - still allow login but show message
        // Navigation will be handled by parent
        onLoginSuccess();
      } else {
        // Full access - proceed to splash screen
        onLoginSuccess();
      }
    }
    // Error is handled by store and displayed below
  };

  const handleMultiDeviceConfirm = async () => {
    const success = await confirmMultiDevice();
    if (success) {
      if (accessLevel === 'readonly') {
        onLoginSuccess();
      } else {
        onLoginSuccess();
      }
    }
  };

  const isFormValid = username.trim().length > 0 && password.trim().length > 0;
  const displayError = localError || error;

  return (
    <div className="app" style={{ 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'linear-gradient(135deg, var(--bg-primary) 0%, var(--bg-secondary) 100%)',
    }}>
      <div className="card" style={{ 
        maxWidth: '480px', 
        width: '90%',
        padding: '24px',
        boxShadow: 'var(--shadow-lg), 0 0 60px rgba(0, 212, 255, 0.1)',
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <h1 style={{ 
            fontSize: '2rem', 
            fontWeight: 700, 
            marginBottom: '8px',
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-secondary) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            CreaseCast
          </h1>
          <p style={{ 
            color: 'var(--text-secondary)', 
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            lineHeight: '1.4',
          }}>
            Professional Live Cricket Scoring & Broadcast Graphics
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          {/* Username Input */}
          <div className="form-group">
            <label className="label" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              type="text"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              autoComplete="username"
              disabled={isLoading}
              style={{
                fontSize: '18px',
                padding: '16px',
                minHeight: '56px',
              }}
            />
          </div>

          {/* Password Input */}
          <div className="form-group">
            <label className="label" htmlFor="password">
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={isLoading}
                style={{
                  fontSize: '18px',
                  padding: '16px',
                  paddingRight: '48px',
                  minHeight: '56px',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '8px',
                  fontSize: '18px',
                }}
                disabled={isLoading}
              >
                {showPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
          </div>

          {/* Error Message */}
          {displayError && (
            <div style={{
              padding: '12px 16px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              marginBottom: '24px',
              color: 'var(--accent-danger)',
              fontSize: '14px',
            }}>
              {displayError}
            </div>
          )}

          {/* Login Button */}
          <button
            type="submit"
            className="button button-primary"
            disabled={!isFormValid || isLoading}
            style={{
              width: '100%',
              fontSize: '18px',
              padding: '16px',
              minHeight: '56px',
            }}
          >
            {isLoading ? 'Logging in...' : 'Login'}
          </button>
        </form>

          {/* Footer Info */}
          <div style={{
            marginTop: '24px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-color)',
            textAlign: 'center',
          }}>
            <p style={{ 
              color: 'var(--text-muted)', 
              fontSize: '11px',
            }}>
              Secure authentication required for access
            </p>
          </div>
      </div>

      {/* Multi-Device Warning Dialog */}
      {multiDeviceWarning && (
        <MultiDeviceWarning
          onConfirm={handleMultiDeviceConfirm}
          onCancel={cancelMultiDevice}
        />
      )}
    </div>
  );
}
