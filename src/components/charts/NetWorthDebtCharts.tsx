import React, { useMemo, useRef, useState } from 'react';
import type { Account, DebtItem, FxRate, RecurringBill, Transaction } from '../../types';
import { formatMoney, getFxMultiplier } from '../../utils/currency';
import { db } from '../../db/database';

interface Props {
  recurringBills: RecurringBill[];
  accounts: Account[];
  debts: DebtItem[];
  transactions: Transaction[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
}

function simulateDebtStrategy(
  debts: DebtItem[],
  extraMonthly: number,
  strategy: 'snowball' | 'avalanche'
): { months: number; totalInterest: number; balancesByMonth: number[] } {
  const items = debts.map((d) => ({ ...d, rem: d.balance }));
  const balancesByMonth: number[] = [items.reduce((s, d) => s + d.rem, 0)];
  let totalInterest = 0;
  let months = 0;

  while (items.some((d) => d.rem > 0.5) && months < 120) {
    months++;
    let pool = extraMonthly;
    for (const d of items) {
      if (d.rem <= 0) continue;
      const interest = (d.rem * (d.apr / 100)) / 12;
      totalInterest += interest;
      d.rem += interest;
      const pay = Math.min(d.rem, d.minPayment);
      d.rem -= pay;
    }

    const ordered = items
      .filter((d) => d.rem > 0)
      .sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr : a.rem - b.rem));

    for (const target of ordered) {
      if (pool <= 0) break;
      const apply = Math.min(target.rem, pool);
      target.rem -= apply;
      pool -= apply;
    }
    balancesByMonth.push(Math.max(0, items.reduce((s, d) => s + d.rem, 0)));
  }

  return { months, totalInterest, balancesByMonth };
}

export const NetWorthDebtCharts: React.FC<Props> = ({
  recurringBills,
  accounts,
  debts,
  transactions,
  rates,
  baseCurrency,
  privacyBlur,
}) => {
  // 16. Net worth scrub month index
  const [nwIdx, setNwIdx] = useState<number>(5);
  const nwRef = useRef<SVGSVGElement | null>(null);
  // 17. Debt extra monthly payment slider
  const [extraPayment, setExtraPayment] = useState<number>(250);

  // 15. Subscription & Bill Timeline
  const canceledMonthlySaved = recurringBills
    .filter((b) => b.simulatedCancel)
    .reduce((s, b) => s + b.amount * getFxMultiplier(b.currency, baseCurrency, rates), 0);
  const totalSubMonthly = recurringBills.reduce(
    (s, b) => s + (b.simulatedCancel ? 0 : b.amount * getFxMultiplier(b.currency, baseCurrency, rates)),
    0
  );

  // 16. Net Worth Stacked Area (Assets vs Liabilities over last 6 months)
  const netWorthSeries = useMemo(() => {
    const currentAssets = accounts
      .filter((a) => a.type !== 'credit_card')
      .reduce((s, a) => s + Math.max(0, a.balance * getFxMultiplier(a.currency, baseCurrency, rates)), 0);
    const currentCards = accounts
      .filter((a) => a.type === 'credit_card')
      .reduce((s, a) => s + Math.max(0, a.balance * getFxMultiplier(a.currency, baseCurrency, rates)), 0);
    const totalAssetsNow = currentAssets + currentCards;
    const totalLiabNow = debts.reduce((s, d) => s + d.balance, 0);

    const points: Array<{ label: string; assets: number; liabilities: number; milestone?: string }> = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      const monthNet = transactions
        .filter((t) => t.timestamp.slice(0, 7) === key)
        .reduce((s, t) => s + (t.type === 'income' ? t.baseAmount : t.type === 'expense' ? -t.baseAmount : 0), 0);
      const assets = Math.max(2000, totalAssetsNow - i * 850 + monthNet * 0.25);
      const liabilities = Math.max(0, totalLiabNow + i * 380);
      points.push({
        label,
        assets,
        liabilities,
        milestone: i === 3 ? 'Bonus Saved' : i === 0 ? 'Current' : undefined,
      });
    }
    return points;
  }, [accounts, debts, transactions, rates, baseCurrency]);

  const maxNW = Math.max(1, ...netWorthSeries.map((p) => p.assets + p.liabilities));
  const activeNW = netWorthSeries[nwIdx] ?? netWorthSeries[netWorthSeries.length - 1];

  // 17. Snowball vs Avalanche Debt Payoff Projection
  const debtSim = useMemo(() => {
    const snowball = simulateDebtStrategy(debts, extraPayment, 'snowball');
    const avalanche = simulateDebtStrategy(debts, extraPayment, 'avalanche');
    const maxMonths = Math.max(snowball.months, avalanche.months, 1);
    const maxBal = Math.max(1, snowball.balancesByMonth[0] ?? 1);
    const interestSaved = Math.max(0, snowball.totalInterest - avalanche.totalInterest);
    return { snowball, avalanche, maxMonths, maxBal, interestSaved };
  }, [debts, extraPayment]);

  const handleNwTouch = (clientX: number) => {
    if (!nwRef.current) return;
    const rect = nwRef.current.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setNwIdx(Math.min(netWorthSeries.length - 1, Math.floor(rel * netWorthSeries.length)));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 15. Subscription & Bill Timeline */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              15. Subscription & Bill Timeline
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Tap any bubble to simulate canceling & preview annual savings
            </p>
          </div>
          <div style={{ textAlign: 'right', fontSize: 11 }}>
            <div style={{ color: '#94a3b8' }}>Active/mo</div>
            <strong className={privacyBlur ? 'privacy-blur-text' : ''}>
              {formatMoney(totalSubMonthly, baseCurrency, rates, privacyBlur)}
            </strong>
          </div>
        </div>

        <svg width="100%" viewBox="0 0 330 120">
          <line x1="16" y1="68" x2="314" y2="68" stroke="rgba(255,255,255,0.16)" strokeWidth="2" />
          {[1, 10, 20, 30].map((day) => {
            const x = 16 + ((day - 1) / 29) * 298;
            return (
              <text key={day} x={x} y="108" textAnchor="middle" fill="#64748b" fontSize="9.5">
                Day {day}
              </text>
            );
          })}
          {recurringBills.map((bill) => {
            const x = 16 + ((Math.min(30, Math.max(1, bill.dayOfMonth)) - 1) / 29) * 298;
            const r = Math.max(8, Math.min(22, Math.sqrt(bill.amount) * 0.65));
            const canceled = Boolean(bill.simulatedCancel);
            return (
              <g
                key={bill.id}
                style={{ cursor: 'pointer' }}
                onClick={() => void db.recurringBills.update(bill.id, { simulatedCancel: !canceled })}
              >
                <circle
                  cx={x}
                  cy="68"
                  r={r}
                  fill={canceled ? 'rgba(239,68,68,0.18)' : 'rgba(46,107,255,0.78)'}
                  stroke={canceled ? '#ef4444' : '#93c5fd'}
                  strokeDasharray={canceled ? '3 2' : 'none'}
                  strokeWidth="1.8"
                />
                <text x={x} y={68 - r - 6} textAnchor="middle" fill={canceled ? '#fca5a5' : '#e2e8f0'} fontSize="8.5">
                  {bill.name.split(' ')[0]}
                </text>
              </g>
            );
          })}
        </svg>

        {canceledMonthlySaved > 0 && (
          <div
            style={{
              marginTop: 6,
              padding: '8px 12px',
              borderRadius: 12,
              background: 'rgba(34,197,94,0.12)',
              border: '1px solid rgba(34,197,94,0.3)',
              fontSize: 12,
              color: '#86efac',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Simulated Cancel Savings:</span>
            <strong className={privacyBlur ? 'privacy-blur-text' : ''}>
              {formatMoney(canceledMonthlySaved * 12, baseCurrency, rates, privacyBlur)}/yr
            </strong>
          </div>
        )}
      </div>

      {/* 16. Net Worth & Account Balance Area Chart */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              16. Net Worth & Balance Area
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Scrub across milestones · Assets vs Liabilities
            </p>
          </div>
          {activeNW && (
            <div style={{ textAlign: 'right', fontSize: 11 }}>
              <div style={{ color: '#94a3b8' }}>{activeNW.label} Net Worth</div>
              <strong className={privacyBlur ? 'privacy-blur-text' : ''} style={{ color: '#22c55e' }}>
                {formatMoney(activeNW.assets - activeNW.liabilities, baseCurrency, rates, privacyBlur, true)}
              </strong>
            </div>
          )}
        </div>

        <svg
          ref={nwRef}
          width="100%"
          viewBox="0 0 330 160"
          style={{ touchAction: 'none', cursor: 'ew-resize' }}
          onPointerDown={(e) => handleNwTouch(e.clientX)}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handleNwTouch(e.clientX);
          }}
        >
          {/* Assets Area */}
          <polygon
            fill="rgba(46,107,255,0.3)"
            stroke="#2e6bff"
            strokeWidth="2"
            points={`14,136 ${netWorthSeries
              .map((p, i) => {
                const x = 14 + (i / (netWorthSeries.length - 1)) * 302;
                const y = 136 - (p.assets / maxNW) * 116;
                return `${x},${y}`;
              })
              .join(' ')} 316,136`}
          />
          {/* Liabilities Area */}
          <polygon
            fill="rgba(239,68,68,0.25)"
            stroke="#ef4444"
            strokeWidth="1.8"
            points={`14,136 ${netWorthSeries
              .map((p, i) => {
                const x = 14 + (i / (netWorthSeries.length - 1)) * 302;
                const y = 136 - (p.liabilities / maxNW) * 116;
                return `${x},${y}`;
              })
              .join(' ')} 316,136`}
          />

          {netWorthSeries.map((p, i) => {
            const x = 14 + (i / (netWorthSeries.length - 1)) * 302;
            const y = 136 - (p.assets / maxNW) * 116;
            return (
              <g key={p.label}>
                {p.milestone && (
                  <text x={x} y={Math.max(12, y - 8)} textAnchor="middle" fill="#cbd5e1" fontSize="8.5">
                    {p.milestone}
                  </text>
                )}
                <circle cx={x} cy={y} r={nwIdx === i ? 4.5 : 2.5} fill="#ffffff" />
                <text x={x} y="152" textAnchor="middle" fill={nwIdx === i ? '#fff' : '#94a3b8'} fontSize="9.5">
                  {p.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 17. Debt Payoff Projection Curve (Snowball vs Avalanche) */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              17. Debt Payoff: Snowball vs. Avalanche
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Extra monthly payment:{' '}
              <strong className={privacyBlur ? 'privacy-blur-text' : ''} style={{ color: '#2e6bff' }}>
                {formatMoney(extraPayment, baseCurrency, rates, privacyBlur)}/mo
              </strong>
            </p>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={1200}
          step={50}
          value={extraPayment}
          aria-label="Extra monthly debt payment"
          onChange={(e) => setExtraPayment(Number(e.target.value))}
          style={{ width: '100%', accentColor: '#2e6bff', marginBottom: 8 }}
        />

        <svg width="100%" viewBox="0 0 330 150">
          <polyline
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.3"
            strokeDasharray="4 3"
            points={debtSim.snowball.balancesByMonth
              .map((b, i) => {
                const x = 14 + (i / debtSim.maxMonths) * 302;
                const y = 132 - (b / debtSim.maxBal) * 112;
                return `${x},${y}`;
              })
              .join(' ')}
          />
          <polyline
            fill="none"
            stroke="#22c55e"
            strokeWidth="2.6"
            points={debtSim.avalanche.balancesByMonth
              .map((b, i) => {
                const x = 14 + (i / debtSim.maxMonths) * 302;
                const y = 132 - (b / debtSim.maxBal) * 112;
                return `${x},${y}`;
              })
              .join(' ')}
          />
          <text x="14" y="146" fill="#94a3b8" fontSize="9.5">
            Month 0
          </text>
          <text x="316" y="146" textAnchor="end" fill="#94a3b8" fontSize="9.5">
            {debtSim.maxMonths} mos
          </text>
        </svg>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6, fontSize: 11 }}>
          <div style={{ background: '#181a24', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ color: '#22c55e', fontWeight: 700 }}>Avalanche ({debtSim.avalanche.months}m)</div>
            <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ color: '#cbd5e1', marginTop: 2 }}>
              Interest: {formatMoney(debtSim.avalanche.totalInterest, baseCurrency, rates, privacyBlur)}
            </div>
          </div>
          <div style={{ background: '#181a24', borderRadius: 12, padding: '8px 10px' }}>
            <div style={{ color: '#f59e0b', fontWeight: 700 }}>Snowball ({debtSim.snowball.months}m)</div>
            <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ color: '#cbd5e1', marginTop: 2 }}>
              Saves {formatMoney(debtSim.interestSaved, baseCurrency, rates, privacyBlur)} w/ Avalanche
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
