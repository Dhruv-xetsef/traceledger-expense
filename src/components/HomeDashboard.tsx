import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  Eye,
  EyeOff,
  Home as HomeIcon,
  MoreVertical,
  Navigation,
  ReceiptText,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import type { Account, AppSettings, FxRate, Transaction } from '../types';
import { CATEGORY_TREE } from '../types';
import { formatMoney } from '../utils/currency';
import { AccountLogo } from './AccountLogo';

interface HomeDashboardProps {
  settings: AppSettings;
  accounts: Account[];
  transactions: Transaction[];
  rates: FxRate[];
  onTogglePrivacyBlur: () => void;
  onOpenSettings: () => void;
  onOpenWallet: () => void;
  onQuickAction: (action: 'transfer' | 'taxes' | 'transport' | 'utility') => void;
  onInspectTransactions: (title: string, subtitle: string, txs: Transaction[]) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  settings,
  accounts,
  transactions,
  rates,
  onTogglePrivacyBlur,
  onOpenSettings,
  onOpenWallet,
  onQuickAction,
  onInspectTransactions,
}) => {
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [revealDigits, setRevealDigits] = useState(false);
  const [txFilter, setTxFilter] = useState<'all' | 'expense' | 'income'>('all');

  const sortedTxs = useMemo(() => {
    return [...transactions]
      .filter((t) => (txFilter === 'all' ? true : t.type === txFilter))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [transactions, txFilter]);

  const accMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const activeAccount = accounts[activeCardIdx] ?? accounts[0];

  return (
    <div style={{ padding: '4px 18px 0' }}>
      {/* Top Bar matching uploaded screenshot */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 20,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #2e6bff, #1d4ed8)',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              fontSize: 16,
              color: '#fff',
              border: '2px solid rgba(255,255,255,0.14)',
            }}
          >
            {settings.profileName.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#cbd5e1', fontWeight: 500 }}>Hello!</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              Start your day with <strong style={{ color: '#e2e8f0' }}>{settings.profileName}</strong>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            aria-label={settings.privacyBlur ? 'Disable privacy blur' : 'Enable privacy blur'}
            onClick={onTogglePrivacyBlur}
            className="tap-target"
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: settings.privacyBlur ? 'rgba(46,107,255,0.22)' : '#171923',
              border: '1px solid rgba(255,255,255,0.08)',
              color: settings.privacyBlur ? '#93c5fd' : '#e2e8f0',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            {settings.privacyBlur ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>

          <button
            type="button"
            aria-label="Open Vault Settings"
            onClick={onOpenSettings}
            className="tap-target"
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: '#171923',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#e2e8f0',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <Settings size={20} />
          </button>
        </div>
      </div>

      {/* Cards Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <h2 className="font-display" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
          Cards & Accounts
        </h2>
        <button
          type="button"
          onClick={onOpenWallet}
          aria-label="Manage all accounts and cards"
          className="tap-target"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#cbd5e1',
            display: 'grid',
            placeItems: 'center',
            cursor: 'pointer',
          }}
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* Horizontal Swipeable Cards / Bank Accounts / Cash Carousel */}
      {activeAccount && (
        <div>
          <div
            className="no-scrollbar"
            onScroll={(e) => {
              const el = e.currentTarget;
              const idx = Math.round(el.scrollLeft / Math.max(1, el.clientWidth - 20));
              if (idx !== activeCardIdx && idx >= 0 && idx < accounts.length) setActiveCardIdx(idx);
            }}
            style={{
              display: 'flex',
              overflowX: 'auto',
              scrollSnapType: 'x mandatory',
              gap: 12,
            }}
          >
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="credit-card-visual"
                style={{
                  minWidth: '100%',
                  scrollSnapAlign: 'start',
                  padding: '22px 22px 20px',
                  position: 'relative',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div
                      className={settings.privacyBlur ? 'privacy-blur-text' : ''}
                      style={{
                        fontSize: 30,
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        fontFamily: 'Plus Jakarta Sans, sans-serif',
                      }}
                    >
                      {formatMoney(acc.balance, acc.currency, rates, settings.privacyBlur)}
                    </div>
                    <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
                      {acc.name} · {acc.institution}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Account options"
                    onClick={onOpenWallet}
                    className="tap-target"
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#cbd5e1',
                      display: 'grid',
                      placeItems: 'center',
                      cursor: 'pointer',
                      marginRight: -10,
                      marginTop: -8,
                    }}
                  >
                    <MoreVertical size={20} />
                  </button>
                </div>

                {/* Masked card/account number + eye reveal */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 22 }}>
                  <span style={{ fontSize: 14, color: '#94a3b8', letterSpacing: '0.1em' }}>
                    {acc.type === 'cash'
                      ? 'PHYSICAL CASH'
                      : revealDigits
                        ? `4532 8910 3310 ${acc.last4 ?? '7860'}`
                        : `**** ${acc.last4 ?? '7860'}`}
                  </span>
                  {acc.type !== 'cash' && (
                    <button
                      type="button"
                      onClick={() => setRevealDigits((v) => !v)}
                      aria-label="Toggle masked digits"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        padding: 6,
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      {revealDigits ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  )}
                </div>

                {/* Bottom row: Expiry / Type + Network or Custom Bank Logo */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 24,
                  }}
                >
                  <span style={{ fontSize: 14, color: '#cbd5e1', fontWeight: 500 }}>
                    {acc.expiry ?? (acc.type === 'cash' ? 'Offline Wallet' : `${acc.currency} Account`)}
                  </span>

                  {acc.logoDataUrl || acc.logoPreset === 'sbi' || acc.logoPreset === 'hdfc' || acc.logoPreset === 'icici' || acc.type === 'cash' ? (
                    <AccountLogo account={acc} size={34} />
                  ) : (
                    <span
                      style={{
                        fontFamily: 'Plus Jakarta Sans, sans-serif',
                        fontWeight: 800,
                        fontStyle: 'italic',
                        fontSize: 19,
                        letterSpacing: '0.04em',
                        color: '#f8fafc',
                      }}
                    >
                      {acc.network ?? 'VISA'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Carousel Dots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {accounts.map((a, idx) => (
              <span
                key={a.id}
                style={{
                  width: idx === activeCardIdx ? 14 : 6,
                  height: 6,
                  borderRadius: 99,
                  background: idx === activeCardIdx ? '#2e6bff' : '#2d3242',
                  transition: 'all 0.2s ease',
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* 4 Circular Quick Actions matching screenshot */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 10,
          marginTop: 20,
          marginBottom: 24,
        }}
      >
        {(
          [
            { id: 'transfer', label: 'Transfer', icon: ArrowLeftRight, primary: true },
            { id: 'taxes', label: 'Taxes', icon: HomeIcon, primary: false },
            { id: 'transport', label: 'Transport', icon: Navigation, primary: false },
            { id: 'utility', label: 'Utility', icon: ReceiptText, primary: false },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onQuickAction(item.id)}
              style={{
                background: 'transparent',
                border: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                color: '#cbd5e1',
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: item.primary ? '#2e6bff' : '#171923',
                  border: item.primary ? 'none' : '1px solid rgba(255,255,255,0.06)',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#ffffff',
                  boxShadow: item.primary ? '0 8px 22px rgba(46, 107, 255, 0.42)' : 'none',
                }}
              >
                <Icon size={21} />
              </div>
              <span style={{ fontSize: 12, fontWeight: item.primary ? 600 : 400 }}>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Recent Transactions ("Recent Sales" style pill rows) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <h3 className="font-display" style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
          Recent Transactions
        </h3>
        <button
          type="button"
          onClick={() =>
            setTxFilter((f) => (f === 'all' ? 'expense' : f === 'expense' ? 'income' : 'all'))
          }
          className="tap-target"
          aria-label="Filter recent transactions"
          style={{
            background: 'transparent',
            border: 'none',
            color: txFilter === 'all' ? '#cbd5e1' : '#2e6bff',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            cursor: 'pointer',
          }}
        >
          {txFilter !== 'all' && <span style={{ textTransform: 'capitalize' }}>{txFilter}</span>}
          <SlidersHorizontal size={18} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {sortedTxs.slice(0, 10).map((tx) => {
          const acc = accMap.get(tx.accountId);
          const color = CATEGORY_TREE[tx.category]?.color ?? '#2e6bff';
          const dt = new Date(tx.timestamp);
          const dateStr = `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}.${String(dt.getFullYear()).slice(-2)}`;
          const isPositive = tx.type === 'income' || tx.type === 'borrow' || tx.type === 'collect_borrower';

          return (
            <button
              key={tx.id}
              type="button"
              className="tx-pill"
              onClick={() =>
                onInspectTransactions(
                  tx.merchant,
                  `${tx.category} / ${tx.subcategory}`,
                  transactions.filter((t) => t.merchant === tx.merchant)
                )
              }
              style={{
                width: '100%',
                minHeight: 68,
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: '#f8fafc',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {acc?.logoDataUrl || acc?.logoPreset === 'sbi' ? (
                  <AccountLogo account={acc} size={42} />
                ) : (
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      background: `${color}28`,
                      border: `1px solid ${color}66`,
                      display: 'grid',
                      placeItems: 'center',
                      fontWeight: 700,
                      fontSize: 14,
                      color: '#f8fafc',
                      flexShrink: 0,
                    }}
                  >
                    {tx.merchant.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{tx.merchant}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    {dateStr} · {tx.category}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <div
                  className={settings.privacyBlur ? 'privacy-blur-text' : ''}
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: isPositive ? '#22c55e' : '#f8fafc',
                  }}
                >
                  {isPositive ? '+' : '-'}
                  {formatMoney(tx.amount, tx.currency, rates, settings.privacyBlur)}
                </div>
                {tx.currency !== settings.baseCurrency && (
                  <div style={{ fontSize: 10, color: '#64748b' }}>
                    ≈ {formatMoney(tx.baseAmount, settings.baseCurrency, rates, settings.privacyBlur)}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
