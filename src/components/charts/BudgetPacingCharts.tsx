import React, { useMemo, useRef, useState } from 'react';
import { CATEGORY_TREE, type Budget, type FxRate, type Transaction } from '../../types';
import { formatMoney } from '../../utils/currency';

interface Props {
  expenses: Transaction[];
  budgets: Budget[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
  onInspectTransactions: (title: string, subtitle: string, txs: Transaction[]) => void;
}

export const BudgetPacingCharts: React.FC<Props> = ({
  expenses,
  budgets,
  rates,
  baseCurrency,
  privacyBlur,
  onInspectTransactions,
}) => {
  const [scrubDay, setScrubDay] = useState<number>(new Date().getDate());
  const paceSvgRef = useRef<SVGSVGElement | null>(null);

  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();

  const totalMonthlyBudget = budgets.reduce((s, b) => s + b.monthlyLimit, 0) || 4000;

  // 8. Burn-Up Cumulative Curve: Current 30d window vs Prior 30d Ghost Curve vs Ideal Linear Budget
  const burnUp = useMemo(() => {
    const curDaily = new Array(daysInMonth).fill(0);
    const ghostDaily = new Array(daysInMonth).fill(0);

    for (const tx of expenses) {
      const diffDays = Math.floor((Date.now() - new Date(tx.timestamp).getTime()) / 86400000);
      if (diffDays >= 0 && diffDays < daysInMonth) {
        const daySlot = daysInMonth - 1 - diffDays;
        curDaily[daySlot] += tx.baseAmount;
      } else if (diffDays >= daysInMonth && diffDays < daysInMonth * 2) {
        const daySlot = daysInMonth * 2 - 1 - diffDays;
        ghostDaily[daySlot] += tx.baseAmount;
      }
    }

    const curCum: number[] = [];
    const ghostCum: number[] = [];
    let cSum = 0;
    let gSum = 0;
    for (let i = 0; i < daysInMonth; i++) {
      cSum += curDaily[i];
      gSum += ghostDaily[i];
      curCum.push(cSum);
      ghostCum.push(gSum);
    }
    const maxY = Math.max(totalMonthlyBudget * 1.05, cSum, gSum, 100);
    return { curCum, ghostCum, maxY, totalCur: cSum };
  }, [expenses, daysInMonth, totalMonthlyBudget]);

  // 9. Bullet Charts per category
  const bulletRows = useMemo(() => {
    const recent30 = expenses.filter(
      (tx) => (Date.now() - new Date(tx.timestamp).getTime()) / 86400000 <= 30
    );
    const spendByCat = new Map<string, { total: number; txs: Transaction[] }>();
    for (const tx of recent30) {
      const entry = spendByCat.get(tx.category) ?? { total: 0, txs: [] };
      entry.total += tx.baseAmount;
      entry.txs.push(tx);
      spendByCat.set(tx.category, entry);
    }
    const monthPct = currentDay / daysInMonth;
    return budgets.map((b) => {
      const data = spendByCat.get(b.category) ?? { total: 0, txs: [] };
      const ratio = data.total / Math.max(1, b.monthlyLimit);
      return {
        ...b,
        actual: data.total,
        txs: data.txs,
        ratio,
        paceTarget: b.monthlyLimit * monthPct,
        color: CATEGORY_TREE[b.category]?.color ?? '#3b82f6',
      };
    });
  }, [expenses, budgets, currentDay, daysInMonth]);

  // 10. Gauge utilization + Daily Safe-To-Spend
  const usedPct = Math.min(1.4, burnUp.totalCur / Math.max(1, totalMonthlyBudget));
  const gaugeColor = usedPct >= 0.95 ? '#ef4444' : usedPct >= 0.75 ? '#f59e0b' : '#22c55e';
  const remainingBudget = Math.max(0, totalMonthlyBudget - burnUp.totalCur);
  const remainingDays = Math.max(1, daysInMonth - currentDay + 1);
  const dailySafe = remainingBudget / remainingDays;

  const handlePaceTouch = (clientX: number) => {
    if (!paceSvgRef.current) return;
    const rect = paceSvgRef.current.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setScrubDay(Math.max(1, Math.min(daysInMonth, Math.round(rel * (daysInMonth - 1)) + 1)));
  };

  const sIdx = Math.max(0, Math.min(daysInMonth - 1, scrubDay - 1));
  const idealAtScrub = (totalMonthlyBudget / daysInMonth) * (sIdx + 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 8. Cumulative Spending Pace Curve (Burn-Up Chart) */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              8. Cumulative Spend Pace
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Scrub horizontally · Solid Blue = Current · Dashed = Ideal · Gray = Prior 30d
            </p>
          </div>
          <div style={{ textAlign: 'right', fontSize: 11 }}>
            <div style={{ color: '#94a3b8' }}>Day {sIdx + 1}</div>
            <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontWeight: 700, color: '#2e6bff' }}>
              {formatMoney(burnUp.curCum[sIdx] ?? 0, baseCurrency, rates, privacyBlur, true)}
            </div>
          </div>
        </div>

        <svg
          ref={paceSvgRef}
          width="100%"
          viewBox="0 0 330 170"
          style={{ touchAction: 'none', cursor: 'ew-resize' }}
          onPointerDown={(e) => handlePaceTouch(e.clientX)}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handlePaceTouch(e.clientX);
          }}
        >
          {/* Ideal linear budget line */}
          <line
            x1="14"
            y1="145"
            x2="316"
            y2={145 - (totalMonthlyBudget / burnUp.maxY) * 124}
            stroke="#22c55e"
            strokeDasharray="4 4"
            strokeWidth="1.8"
          />

          {/* Last month ghost curve */}
          <polyline
            fill="none"
            stroke="rgba(148, 163, 184, 0.45)"
            strokeWidth="1.8"
            strokeDasharray="2 3"
            points={burnUp.ghostCum
              .map((v, i) => {
                const x = 14 + (i / Math.max(1, daysInMonth - 1)) * 302;
                const y = 145 - (v / burnUp.maxY) * 124;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(' ')}
          />

          {/* Current cumulative spend curve */}
          <polyline
            fill="none"
            stroke="#2e6bff"
            strokeWidth="2.8"
            points={burnUp.curCum
              .map((v, i) => {
                const x = 14 + (i / Math.max(1, daysInMonth - 1)) * 302;
                const y = 145 - (v / burnUp.maxY) * 124;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(' ')}
          />

          {/* Scrub cursor */}
          {(() => {
            const cx = 14 + (sIdx / Math.max(1, daysInMonth - 1)) * 302;
            const cy = 145 - ((burnUp.curCum[sIdx] ?? 0) / burnUp.maxY) * 124;
            return (
              <g>
                <line x1={cx} y1="12" x2={cx} y2="148" stroke="rgba(255,255,255,0.22)" />
                <circle cx={cx} cy={cy} r="5" fill="#ffffff" stroke="#2e6bff" strokeWidth="2.5" />
              </g>
            );
          })()}
        </svg>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }}>
          <span className={privacyBlur ? 'privacy-blur-text' : ''}>
            Ideal pace: {formatMoney(idealAtScrub, baseCurrency, rates, privacyBlur, true)}
          </span>
          <span className={privacyBlur ? 'privacy-blur-text' : ''}>
            Prior ghost: {formatMoney(burnUp.ghostCum[sIdx] ?? 0, baseCurrency, rates, privacyBlur, true)}
          </span>
        </div>
      </div>

      {/* 9. Bullet Charts (Budget vs Actual) */}
      <div className="card-surface" style={{ padding: 16 }}>
        <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
          9. Budget vs. Actual Bullet Charts
        </h4>
        <p style={{ margin: '2px 0 12px', fontSize: 11, color: '#94a3b8' }}>
          White marker = Ideal today pace · Vertical line = Monthly cap · Tap to inspect
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {bulletRows.map((row) => {
            const maxBar = Math.max(row.monthlyLimit * 1.15, row.actual, 1);
            const actualPct = Math.min(100, (row.actual / maxBar) * 100);
            const targetPct = (row.monthlyLimit / maxBar) * 100;
            const pacePct = (row.paceTarget / maxBar) * 100;
            const over = row.actual > row.monthlyLimit;
            return (
              <button
                key={row.id}
                type="button"
                onClick={() =>
                  onInspectTransactions(
                    `${row.category} Budget`,
                    `${formatMoney(row.actual, baseCurrency, rates, privacyBlur)} of ${formatMoney(row.monthlyLimit, baseCurrency, rates, privacyBlur)}`,
                    row.txs
                  )
                }
                style={{
                  background: '#181a24',
                  border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  color: '#f8fafc',
                  textAlign: 'left',
                  cursor: 'pointer',
                  minHeight: 52,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                  <span style={{ fontWeight: 600 }}>{row.category}</span>
                  <span className={privacyBlur ? 'privacy-blur-text' : ''} style={{ color: over ? '#fca5a5' : '#cbd5e1' }}>
                    {formatMoney(row.actual, baseCurrency, rates, privacyBlur, true)} /{' '}
                    {formatMoney(row.monthlyLimit, baseCurrency, rates, privacyBlur, true)}
                  </span>
                </div>
                <div style={{ position: 'relative', height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.08)' }}>
                  <div
                    style={{
                      width: `${actualPct}%`,
                      height: '100%',
                      borderRadius: 6,
                      background: over ? '#ef4444' : row.color,
                    }}
                  />
                  {/* Ideal today pace dot */}
                  <div
                    style={{
                      position: 'absolute',
                      left: `${pacePct}%`,
                      top: 2,
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: '#ffffff',
                      transform: 'translateX(-50%)',
                    }}
                  />
                  {/* Target budget marker */}
                  <div
                    style={{
                      position: 'absolute',
                      left: `${targetPct}%`,
                      top: -2,
                      width: 2.5,
                      height: 16,
                      background: '#f8fafc',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 10. Semi-Circular Gauge / Progress Ring */}
      <div className="card-surface" style={{ padding: 16, textAlign: 'center' }}>
        <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
          10. Budget Utilization & Daily Safe-to-Spend
        </h4>
        <p style={{ margin: '2px 0 8px', fontSize: 11, color: '#94a3b8' }}>
          Dynamic green → amber → red threshold meter
        </p>

        <svg width="240" height="140" viewBox="0 0 240 140" style={{ margin: '0 auto' }}>
          <path
            d="M 28 118 A 92 92 0 0 1 212 118"
            fill="none"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M 28 118 A 92 92 0 0 1 212 118"
            fill="none"
            stroke={gaugeColor}
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={`${Math.min(1, usedPct) * 289} 289`}
          />
          <text x="120" y="92" textAnchor="middle" fill="#f8fafc" fontSize="24" fontWeight="800">
            {Math.round(usedPct * 100)}%
          </text>
          <text x="120" y="114" textAnchor="middle" fill="#94a3b8" fontSize="11">
            Monthly Budget Used
          </text>
        </svg>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
            marginTop: 6,
          }}
        >
          <div style={{ background: '#181a24', borderRadius: 14, padding: '10px 12px' }}>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Daily Safe-to-Spend</div>
            <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 16, fontWeight: 700, color: gaugeColor, marginTop: 2 }}>
              {formatMoney(dailySafe, baseCurrency, rates, privacyBlur)}/day
            </div>
          </div>
          <div style={{ background: '#181a24', borderRadius: 14, padding: '10px 12px' }}>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Remaining ({remainingDays}d left)</div>
            <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
              {formatMoney(remainingBudget, baseCurrency, rates, privacyBlur)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
