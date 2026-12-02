import React from 'react';
import { Banknote, Building2, CreditCard } from 'lucide-react';
import type { Account } from '../types';

interface AccountLogoProps {
  account: Pick<Account, 'logoDataUrl' | 'logoPreset' | 'type' | 'name' | 'accentColor'>;
  size?: number;
}

export const AccountLogo: React.FC<AccountLogoProps> = ({ account, size = 40 }) => {
  if (account.logoDataUrl) {
    return (
      <img
        src={account.logoDataUrl}
        alt={account.name}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.32,
          objectFit: 'cover',
          background: '#ffffff',
          border: '1px solid rgba(255,255,255,0.16)',
        }}
      />
    );
  }

  if (account.logoPreset === 'sbi') {
    // State Bank of India iconic circular keyhole emblem
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.32,
          background: '#0c4da2',
          display: 'grid',
          placeItems: 'center',
          border: '1px solid rgba(255,255,255,0.18)',
        }}
      >
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="13" fill="#00b5ef" />
          <circle cx="16" cy="13.5" r="3.4" fill="#0c4da2" />
          <rect x="14.5" y="16" width="3" height="13" fill="#0c4da2" />
        </svg>
      </div>
    );
  }

  if (account.logoPreset === 'hdfc') {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.32,
          background: '#004c8f',
          display: 'grid',
          placeItems: 'center',
          border: '1px solid rgba(255,255,255,0.18)',
        }}
      >
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24">
          <rect x="2" y="2" width="20" height="20" fill="#ed232a" rx="2" />
          <rect x="7" y="7" width="10" height="10" fill="#ffffff" />
          <rect x="10" y="10" width="4" height="4" fill="#004c8f" />
        </svg>
      </div>
    );
  }

  if (account.logoPreset === 'icici') {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.32,
          background: '#b91c1c',
          display: 'grid',
          placeItems: 'center',
          color: '#fff',
          fontWeight: 800,
          fontSize: size * 0.34,
        }}
      >
        IC
      </div>
    );
  }

  if (account.type === 'cash' || account.logoPreset === 'cash') {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.32,
          background: 'rgba(16, 185, 129, 0.16)',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          display: 'grid',
          placeItems: 'center',
          color: '#34d399',
        }}
      >
        <Banknote size={size * 0.52} />
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        background: `${account.accentColor}26`,
        border: `1px solid ${account.accentColor}55`,
        display: 'grid',
        placeItems: 'center',
        color: '#e2e8f0',
      }}
    >
      {account.type === 'credit_card' ? (
        <CreditCard size={size * 0.5} />
      ) : (
        <Building2 size={size * 0.5} />
      )}
    </div>
  );
};
