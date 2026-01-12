import '../App.css';

interface MultiDeviceWarningProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export default function MultiDeviceWarning({ onConfirm, onCancel }: MultiDeviceWarningProps) {
  return (
    <>
      <div 
        className="broadcast-overlay" 
        onClick={onCancel}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(10, 14, 39, 0.8)',
          backdropFilter: 'blur(4px)',
          zIndex: 999,
        }}
      />
      <div 
        className="broadcast-popup"
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'var(--bg-card)',
          border: '2px solid var(--accent-primary)',
          borderRadius: '16px',
          padding: '32px',
          boxShadow: 'var(--shadow-lg), 0 0 60px rgba(0, 212, 255, 0.2)',
          zIndex: 1000,
          minWidth: '400px',
          maxWidth: '600px',
        }}
      >
        <h2 style={{ 
          marginBottom: '16px', 
          textAlign: 'center', 
          color: 'var(--accent-warning)',
          fontSize: '1.5rem',
        }}>
          ⚠️ Multi-Device Warning
        </h2>
        
        <p style={{ 
          marginBottom: '24px', 
          lineHeight: '1.6', 
          color: 'var(--text-secondary)',
          fontSize: '1rem',
        }}>
          This account was last used on another device. Continuing will update the active device for this account.
        </p>

        <div style={{ 
          marginBottom: '24px', 
          padding: '12px',
          background: 'rgba(245, 158, 11, 0.1)',
          borderRadius: '8px',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          fontSize: '14px',
          color: 'var(--accent-warning)',
        }}>
          <strong>Note:</strong> Only one device can be active at a time. The previous device will be logged out.
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
          <button 
            className="button button-secondary" 
            onClick={onCancel}
            style={{ flex: 1 }}
          >
            Cancel
          </button>
          <button 
            className="button button-primary" 
            onClick={onConfirm}
            style={{ flex: 1 }}
          >
            Continue Login
          </button>
        </div>
      </div>
    </>
  );
}
