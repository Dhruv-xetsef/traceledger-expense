import React, { useMemo, useState } from 'react';
import type { Account, Budget, DebtItem, FxRate, RecurringBill, Transaction } from '../types';
import { formatMoney } from '../utils/currency';
import { SpendingCharts } from './charts/SpendingCharts';
import { CashFlowCharts } from './charts/CashFlowCharts';
import { BudgetPacingCharts } from './charts/BudgetPacingCharts';
import { BehavioralCharts } from './charts/BehavioralCharts';
import { NetWorthDebtCharts } from './charts/NetWorthDebtCharts';

interface AnalyticsViewProps {
  transactions: Transaction[];
  accounts: Account[];
  budgets: Budget[];
  recurringBills: RecurringBill[];
  debts: DebtItem[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
  onInspectTransactions: (
    title: string,
    subtitle: string,
    txs: Transaction[],
    enableOutlierToggle?: boolean
  ) => void;
}

type SectionKey = 'all' | 'spending' | 'cashflow' | 'budgets' | 'behavioral' | 'debt';

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  transactions,
  accounts,
  budgets,
  recurringBills,
  debts,
  rates,
  baseCurrency,
  privacyBlur,
  onInspectTransactions,
}) => {
  const [section, setSection] = useState<SectionKey>('spending');

  const expenses = useMemo(() => transactions.filter((t) => t.type === 'expense'), [transactions]);
  const totalIn = useMemo(
    () => transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.baseAmount, 0),
    [transactions]
  );
  const totalOut = useMemo(() => expenses.reduce((s, t) => s + t.baseAmount, 0), [expenses]);

  const sections: Array<{ id: SectionKey; label: string }> = [
    { id: 'spending', label: '1. Spending (4)' },
    { id: 'cashflow', label: '2. Cash Flow (3)' },
    { id: 'budgets', label: '3. Budgets (3)' },
    { id: 'behavioral', label: '4. Trends (4)' },
    { id: 'debt', label: '5. Subs & Debt (3)' },
    { id: 'all', label: 'All 17 Graphs' },
  ];

  return (
    <div style={{ padding: '4px 16px 16px' }}>
      <div style={{ marginBottom: 14 }}>
        <h2 className="font-display" style={{ margin: 0, fontSize: 22 }}>
          Analytics Suite
        </h2>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94a3b8' }}>
          17 touch-interactive offline charts · Tap to drill down or scrub horizontally
        </p>
      </div>

      {/* Summary Inflow / Outflow / Net KPI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
        <div className="card-surface" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: '#94a3b8' }}>Total Inflow</div>
          <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 14, fontWeight: 700, color: '#22c55e', marginTop: 3 }}>
            {formatMoney(totalIn, baseCurrency, rates, privacyBlur, true)}
          </div>
        </div>
        <div className="card-surface" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: '#94a3b8' }}>Total Outflow</div>
          <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 14, fontWeight: 700, color: '#f8fafc', marginTop: 3 }}>
            {formatMoney(totalOut, baseCurrency, rates, privacyBlur, true)}
          </div>
        </div>
        <div className="card-surface" style={{ padding: '10px 12px' }}>
          <div style={{ fontSize: 10, color: '#94a3b8' }}>Net Retained</div>
          <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 14, fontWeight: 700, color: '#2e6bff', marginTop: 3 }}>
            {formatMoney(totalIn - totalOut, baseCurrency, rates, privacyBlur, true)}
          </div>
        </div>
      </div>

      {/* Sticky Horizontal Section Switcher */}
      <div
        className="no-scrollbar"
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          paddingBottom: 10,
          marginBottom: 8,
          position: 'sticky',
          top: 0,
          zIndex: 10,
          background: '#0b0c10',
        }}
      >
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            style={{
              minHeight: 42,
              padding: '0 14px',
              borderRadius: 99,
              border: '1px solid rgba(255,255,255,0.08)',
              background: section === s.id ? '#2e6bff' : '#151822',
              color: section === s.id ? '#ffffff' : '#94a3b8',
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {(section === 'spending' || section === 'all') && (
          <SpendingCharts
            expenses={expenses}
            rates={rates}
            baseCurrency={baseCurrency}
            privacyBlur={privacyBlur}
            onInspectTransactions={onInspectTransactions}
          />
        )}
        {(section === 'cashflow' || section === 'all') && (
          <CashFlowCharts
            transactions={transactions}
            accounts={accounts}
            rates={rates}
            baseCurrency={baseCurrency}
            privacyBlur={privacyBlur}
          />
        )}
        {(section === 'budgets' || section === 'all') && (
          <BudgetPacingCharts
            expenses={expenses}
            budgets={budgets}
            rates={rates}
            baseCurrency={baseCurrency}
            privacyBlur={privacyBlur}
            onInspectTransactions={onInspectTransactions}
          />
        )}
        {(section === 'behavioral' || section === 'all') && (
          <BehavioralCharts
            expenses={expenses}
            rates={rates}
            baseCurrency={baseCurrency}
            privacyBlur={privacyBlur}
            onInspectTransactions={onInspectTransactions}
          />
        )}
        {(section === 'debt' || section === 'all') && (
          <NetWorthDebtCharts
            recurringBills={recurringBills}
            accounts={accounts}
            debts={debts}
            transactions={transactions}
            rates={rates}
            baseCurrency={baseCurrency}
            privacyBlur={privacyBlur}
          />
        )}
      </div>
    </div>
  );
};
