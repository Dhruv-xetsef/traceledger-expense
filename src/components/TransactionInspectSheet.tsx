import React from 'react';
import { X, Tag, CheckCircle2, Ban } from 'lucide-react';
import type { Account, FxRate, Transaction } from '../types';
import { CATEGORY_TREE } from '../types';
import { formatMoney } from '../utils/currency';
import { useAndroidBack } from '../hooks/useAndroidBack';
import { overrideTransactionCategory } from '../db/database';

interface TransactionInspectSheetProps {
  title: string;
  subtitle?: string;
  transactions: Transaction[];
  accounts: Account[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
  onClose: () => void;
  onToggleOutlierExclude?: (tx: Transaction) => Promise<void>;
}

export const TransactionInspectSheet: React.FC<TransactionInspectSheetProps> = ({
  title,
  subtitle,
  transactions,
  accounts,
  rates,
  baseCurrency,
  privacyBlur,
  onClose,
  onToggleOutlierExclude,
}) => {
  useAndroidBack(true, onClose, 'tx-inspect-sheet');
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const total = transactions.reduce((s, t) => s + t.baseAmount, 0);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            width: 42,
            height: 4,
            borderRadius: 99,
            background: 'rgba(255,255,255,0.2)',
            margin: '0 auto 14px',
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h3 className="font-display" style={{ margin: 0, fontSize: 18 }}>
              {title}
            </h3>
            {subtitle && (
              <p style={{ margin: '2px 0 0', fontSize: 12, color: '#94a3b8' }}>{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="tap-target"
            style={{
              background: '#1b1e29',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '50%',
              color: '#e2e8f0',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            padding: '10px 14px',
            borderRadius: 14,
            background: '#1a1d28',
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: 14,
            fontSize: 13,
          }}
        >
          <span style={{ color: '#94a3b8' }}>{transactions.length} transactions</span>
          <strong className={privacyBlur ? 'privacy-blur-text' : ''}>
            {formatMoney(total, baseCurrency, rates, privacyBlur)}
          </strong>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {transactions.length === 0 && (
            <p style={{ color: '#64748b', textAlign: 'center', padding: '20px 0', fontSize: 13 }}>
              No matching transactions found.
            </p>
          )}
          {transactions.map((tx) => {
            const acc = accMap.get(tx.accountId);
            const catColor = CATEGORY_TREE[tx.category]?.color ?? '#3b82f6';
            return (
              <div
                key={tx.id}
                style={{
                  background: '#181a24',
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: 18,
                  padding: '12px 14px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{tx.merchant}</div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                      {tx.timestamp.slice(0, 10)} · {acc?.name ?? 'Account'} ·{' '}
                      <span style={{ color: catColor }}>
                        {tx.category} / {tx.subcategory}
                      </span>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      className={privacyBlur ? 'privacy-blur-text' : ''}
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        color: tx.type === 'income' ? '#22c55e' : '#f8fafc',
                      }}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.baseAmount, baseCurrency, rates, privacyBlur)}
                    </div>
                    {tx.currency !== baseCurrency && (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {formatMoney(tx.amount, tx.currency, rates, privacyBlur)}
                      </div>
                    )}
                  </div>
                </div>

                {tx.note && (
                  <p style={{ margin: '6px 0 0', fontSize: 12, color: '#94a3b8' }}>{tx.note}</p>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, alignItems: 'center' }}>
                  <Tag size={12} color="#64748b" />
                  <select
                    aria-label="Override category"
                    value={tx.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      const firstSub = CATEGORY_TREE[nextCat]?.subcategories[0] ?? 'General';
                      void overrideTransactionCategory(tx.id, nextCat, firstSub, true);
                    }}
                    style={{
                      background: '#0f1118',
                      color: '#cbd5e1',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 10,
                      padding: '4px 8px',
                      fontSize: 11,
                    }}
                  >
                    {Object.keys(CATEGORY_TREE).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {onToggleOutlierExclude && (
                    <button
                      type="button"
                      onClick={() => void onToggleOutlierExclude(tx)}
                      style={{
                        marginLeft: 'auto',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '4px 10px',
                        borderRadius: 10,
                        fontSize: 11,
                        cursor: 'pointer',
                        border: '1px solid rgba(255,255,255,0.1)',
                        background: tx.excludeFromOutliers ? 'rgba(239,68,68,0.16)' : '#0f1118',
                        color: tx.excludeFromOutliers ? '#fca5a5' : '#94a3b8',
                      }}
                    >
                      {tx.excludeFromOutliers ? <CheckCircle2 size={12} /> : <Ban size={12} />}
                      {tx.excludeFromOutliers ? 'Excluded from avg' : 'Exclude outlier'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
