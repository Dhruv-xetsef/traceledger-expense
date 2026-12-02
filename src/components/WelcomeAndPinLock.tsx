import React, { useState } from 'react';
import { ArrowLeftRight, ArrowRight, Delete, Heart, ReceiptText, ShieldCheck } from 'lucide-react';
import { hashPinSha256 } from '../utils/crypto';

interface WelcomeScreenProps {
  onComplete: (profileName: string, pinHash: string | null) => Promise<void>;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onComplete }) => {
  const [step, setStep] = useState<'hero' | 'setup'>('hero');
  const [name, setName] = useState('ROBERT');
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);

  const handleFinish = async (skipPin: boolean) => {
    setSaving(true);
    try {
      const hash = !skipPin && pin.length === 4 ? await hashPinSha256(pin) : null;
      await onComplete(name.trim() || 'ROBERT', hash);
    } finally {
      setSaving(false);
    }
  };

  if (step === 'hero') {
    return (
      <div
        className="halftone-map-bg"
        style={{
          minHeight: '100dvh',
          maxWidth: 480,
          margin: '0 auto',
          padding: 'calc(44px + env(safe-area-inset-top, 0px)) 28px calc(36px + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Top editorial headline matching the uploaded onboarding UI */}
        <div style={{ marginTop: 18 }}>
          <h1
            className="font-display"
            style={{
              fontSize: 48,
              lineHeight: 1.06,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              margin: 0,
            }}
          >
            Manage
            <br />
            your
            <br />
            finances
            <br />
            <span style={{ color: '#2e6bff' }}>simply</span>
          </h1>
          <p style={{ color: '#94a3b8', fontSize: 14, marginTop: 18, maxWidth: 260, lineHeight: 1.5 }}>
            100% offline & zero-telemetry vault. Stored locally in IndexedDB on your device.
          </p>
        </div>

        {/* Scattered floating circular icon badges matching the uploaded image */}
        <div style={{ position: 'relative', height: 260 }}>
          <div
            style={{
              position: 'absolute',
              left: 24,
              top: 16,
              width: 54,
              height: 54,
              borderRadius: '50%',
              background: '#1c1e26',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 10px 24px rgba(0,0,0,0.5)',
            }}
          >
            <ArrowLeftRight size={22} color="#e2e8f0" />
          </div>

          <div
            style={{
              position: 'absolute',
              right: 12,
              top: 0,
              width: 54,
              height: 54,
              borderRadius: '50%',
              background: '#22242d',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 10px 24px rgba(0,0,0,0.5)',
            }}
          >
            <Heart size={22} color="#ffffff" fill="#ffffff" />
          </div>

          <div
            style={{
              position: 'absolute',
              left: '52%',
              top: 108,
              width: 54,
              height: 54,
              borderRadius: '50%',
              background: '#1d1f28',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              placeItems: 'center',
              boxShadow: '0 10px 24px rgba(0,0,0,0.5)',
            }}
          >
            <ReceiptText size={22} color="#e2e8f0" />
          </div>
        </div>

        {/* Bottom row: white vault shield badge on left + electric-blue arrow CTA on right */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: '50%',
              background: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              color: '#0b0c10',
              boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
            }}
            title="Zero Telemetry Offline Vault"
          >
            <ShieldCheck size={26} />
          </div>

          <button
            type="button"
            aria-label="Get Started"
            onClick={() => setStep('setup')}
            className="tap-target"
            style={{
              width: 60,
              height: 60,
              borderRadius: '50%',
              background: '#2e6bff',
              border: 'none',
              color: '#ffffff',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              boxShadow: '0 10px 28px rgba(46, 107, 255, 0.45)',
            }}
          >
            <ArrowRight size={24} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="halftone-map-bg"
      style={{
        minHeight: '100dvh',
        maxWidth: 480,
        margin: '0 auto',
        padding: 'calc(44px + env(safe-area-inset-top, 0px)) 24px calc(36px + env(safe-area-inset-bottom, 0px))',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <h2 className="font-display" style={{ fontSize: 28, margin: '0 0 8px' }}>
          Secure your local vault
        </h2>
        <p style={{ color: '#94a3b8', fontSize: 14, margin: '0 0 24px' }}>
          Customize your greeting name and optional 4-digit SHA-256 PIN lock.
        </p>

        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
          Display Name
        </label>
        <input
          className="input-field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="ROBERT"
          style={{ marginBottom: 20 }}
        />

        <label style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>
          Optional 4-Digit App PIN (auto-locks on launch & background)
        </label>
        <input
          className="input-field"
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="e.g. 2580 (leave blank for no PIN)"
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button
          type="button"
          className="btn-primary"
          disabled={saving || (pin.length > 0 && pin.length < 4)}
          onClick={() => handleFinish(pin.length !== 4)}
          style={{ width: '100%', opacity: pin.length > 0 && pin.length < 4 ? 0.5 : 1 }}
        >
          {pin.length === 4 ? 'Enable PIN & Enter Dashboard' : 'Enter Dashboard'}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={saving}
          onClick={() => handleFinish(true)}
          style={{ width: '100%' }}
        >
          Skip PIN for now
        </button>
      </div>
    </div>
  );
};

interface PinLockOverlayProps {
  expectedPinHash: string;
  profileName: string;
  onUnlock: () => void;
}

export const PinLockOverlay: React.FC<PinLockOverlayProps> = ({
  expectedPinHash,
  profileName,
  onUnlock,
}) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);

  const pressDigit = async (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);
    if (next.length === 4) {
      const hashed = await hashPinSha256(next);
      if (hashed === expectedPinHash) {
        setDigits('');
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => setDigits(''), 350);
      }
    }
  };

  return (
    <div
      className="halftone-map-bg"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 'calc(56px + env(safe-area-inset-top, 0px)) 24px calc(38px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            background: '#171a24',
            border: '1px solid rgba(255,255,255,0.1)',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 16px',
            color: '#2e6bff',
          }}
        >
          <ShieldCheck size={28} />
        </div>
        <h2 className="font-display" style={{ margin: 0, fontSize: 24 }}>
          Unlock Vault
        </h2>
        <p style={{ margin: '6px 0 0', color: '#94a3b8', fontSize: 13 }}>
          {profileName} · Offline SHA-256 PIN Lock
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 28 }}>
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{
                width: 16,
                height: 16,
                borderRadius: '50%',
                background:
                  idx < digits.length ? (error ? '#ef4444' : '#2e6bff') : 'rgba(255,255,255,0.14)',
                transition: 'all 0.15s ease',
              }}
            />
          ))}
        </div>
        {error && (
          <p style={{ color: '#ef4444', fontSize: 13, marginTop: 12 }}>
            Incorrect PIN. Try again.
          </p>
        )}
      </div>

      {/* Android 48x48+ numeric touch keypad */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 76px)',
          gap: 14,
          justifyContent: 'center',
        }}
      >
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => pressDigit(n)}
            style={{
              width: 76,
              height: 64,
              borderRadius: 20,
              background: '#151822',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#f8fafc',
              fontSize: 22,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {n}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => pressDigit('0')}
          style={{
            width: 76,
            height: 64,
            borderRadius: 20,
            background: '#151822',
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#f8fafc',
            fontSize: 22,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          0
        </button>
        <button
          type="button"
          aria-label="Backspace"
          onClick={() => setDigits((d) => d.slice(0, -1))}
          style={{
            width: 76,
            height: 64,
            borderRadius: 20,
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
          }}
        >
          <Delete size={24} />
        </button>
      </div>
    </div>
  );
};
