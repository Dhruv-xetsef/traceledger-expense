import React, { useMemo, useRef, useState } from 'react';
import { CATEGORY_TREE, type Account, type FxRate, type Transaction } from '../../types';
import { formatMoney } from '../../utils/currency';

interface Props {
  transactions: Transaction[];
  accounts: Account[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
}

export const CashFlowCharts: React.FC<Props> = ({
  transactions,
  accounts,
  rates,
  baseCurrency,
  privacyBlur,
}) => {
  // 5. Sankey selected flow band
  const [selectedFlow, setSelectedFlow] = useState<{ label: string; amount: number } | null>(null);
  // 6. Diverging Cash Flow scrub index
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const divergingRef = useRef<SVGSVGElement | null>(null);
  // 7. Waterfall selected step
  const [waterfallIdx, setWaterfallIdx] = useState<number | null>(null);

  // Sankey data: Income Sources -> Core Pool -> Expense Categories + Net Savings
  const sankey = useMemo(() => {
    const incomeSources = new Map<string, number>();
    const expenseCats = new Map<string, number>();
    let totalIn = 0;
    let totalOut = 0;

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIn += tx.baseAmount;
        incomeSources.set(tx.subcategory, (incomeSources.get(tx.subcategory) ?? 0) + tx.baseAmount);
      } else if (tx.type === 'expense') {
        totalOut += tx.baseAmount;
        expenseCats.set(tx.category, (expenseCats.get(tx.category) ?? 0) + tx.baseAmount);
      }
    }
    const savings = Math.max(0, totalIn - totalOut);
    const leftNodes = Array.from(incomeSources.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 4);
    const rightNodes = [
      ...Array.from(expenseCats.entries())
        .map(([name, value]) => ({
          name,
          value,
          color: CATEGORY_TREE[name]?.color ?? '#3b82f6',
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5),
      ...(savings > 0 ? [{ name: 'Net Savings', value: savings, color: '#22c55e' }] : []),
    ];

    return { leftNodes, rightNodes, totalIn: totalIn || 1, totalOut, savings };
  }, [transactions]);

  // Diverging monthly data (last 6 months)
  const monthlyFlow = useMemo(() => {
    const buckets = new Map<string, { label: string; income: number; expense: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short' });
      buckets.set(key, { label, income: 0, expense: 0 });
    }
    for (const tx of transactions) {
      const key = tx.timestamp.slice(0, 7);
      const b = buckets.get(key);
      if (!b) continue;
      if (tx.type === 'income') b.income += tx.baseAmount;
      if (tx.type === 'expense') b.expense += tx.baseAmount;
    }
    return Array.from(buckets.values()).map((b) => ({
      ...b,
      net: b.income - b.expense,
    }));
  }, [transactions]);

  const maxDiv = Math.max(
    1,
    ...monthlyFlow.map((m) => Math.max(m.income, m.expense))
  );

  // Waterfall steps: Starting Balance -> Income Additions -> Expense Deductions -> Ending Balance
  const waterfallSteps = useMemo(() => {
    const currentNetCash = accounts.reduce((s, a) => {
      const mult = rates.find((r) => r.currency === a.currency)?.ratePerUSD ?? 1;
      const baseRate = rates.find((r) => r.currency === baseCurrency)?.ratePerUSD ?? 1;
      return s + (a.balance / mult) * baseRate;
    }, 0);

    const recent = transactions.filter((t) => {
      const diff = (Date.now() - new Date(t.timestamp).getTime()) / 86400000;
      return diff <= 30;
    });
    const incomeAdds = recent.filter((t) => t.type === 'income').reduce((s, t) => s + t.baseAmount, 0);
    const catMap = new Map<string, number>();
    for (const t of recent) {
      if (t.type === 'expense') catMap.set(t.category, (catMap.get(t.category) ?? 0) + t.baseAmount);
    }
    const topCats = Array.from(catMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const totalOut = Array.from(catMap.values()).reduce((s, v) => s + v, 0);
    const startBal = currentNetCash - incomeAdds + totalOut;

    const steps: Array<{ label: string; delta: number; start: number; end: number; kind: 'base' | 'add' | 'sub' }> = [];
    steps.push({ label: 'Start', delta: startBal, start: 0, end: startBal, kind: 'base' });
    let cur = startBal;
    steps.push({ label: '+Income', delta: incomeAdds, start: cur, end: cur + incomeAdds, kind: 'add' });
    cur += incomeAdds;
    let accounted = 0;
    for (const [cat, val] of topCats) {
      accounted += val;
      steps.push({ label: `-${cat}`, delta: -val, start: cur, end: cur - val, kind: 'sub' });
      cur -= val;
    }
    const otherOut = Math.max(0, totalOut - accounted);
    if (otherOut > 0.5) {
      steps.push({ label: '-Other', delta: -otherOut, start: cur, end: cur - otherOut, kind: 'sub' });
      cur -= otherOut;
    }
    steps.push({ label: 'Ending', delta: cur, start: 0, end: cur, kind: 'base' });
    return steps;
  }, [accounts, transactions, rates, baseCurrency]);

  const wfMin = Math.min(0, ...waterfallSteps.map((s) => Math.min(s.start, s.end)));
  const wfMax = Math.max(1, ...waterfallSteps.map((s) => Math.max(s.start, s.end)));

  const handleDivergingTouch = (clientX: number) => {
    if (!divergingRef.current) return;
    const rect = divergingRef.current.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.min(monthlyFlow.length - 1, Math.floor(rel * monthlyFlow.length));
    setScrubIdx(idx);
  };

  const activeMonth = scrubIdx !== null ? monthlyFlow[scrubIdx] : monthlyFlow[monthlyFlow.length - 1];

  // Sankey coordinate layout
  const leftTotal = sankey.leftNodes.reduce((s, n) => s + n.value, 0) || 1;
  const rightTotal = sankey.rightNodes.reduce((s, n) => s + n.value, 0) || 1;
  let lY = 14;
  const leftPositioned = sankey.leftNodes.map((n) => {
    const h = Math.max(14, (n.value / leftTotal) * 165);
    const obj = { ...n, y: lY, h };
    lY += h + 8;
    return obj;
  });
  let rY = 14;
  const rightPositioned = sankey.rightNodes.map((n) => {
    const h = Math.max(12, (n.value / rightTotal) * 165);
    const obj = { ...n, y: rY, h };
    rY += h + 6;
    return obj;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 5. Cash Flow Sankey Diagram */}
      <div className="card-surface" style={{ padding: 16 }}>
        <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
          5. Cash Flow Sankey Diagram
        </h4>
        <p style={{ margin: '2px 0 10px', fontSize: 11, color: '#94a3b8' }}>
          Income Sources → Pool → Expenses & Savings (tap any band to trace)
        </p>

        <svg width="100%" viewBox="0 0 340 220" style={{ overflow: 'visible' }}>
          {/* Center Pool Node */}
          <rect x="156" y="18" width="28" height="175" rx="8" fill="#2e6bff" fillOpacity="0.85" />
          <text x="170" y="210" textAnchor="middle" fill="#94a3b8" fontSize="9">
            Cash Pool
          </text>

          {/* Left Income Nodes + Flows */}
          {leftPositioned.map((node, i) => {
            const targetY = 18 + (i / Math.max(1, leftPositioned.length)) * 150;
            const path = `M 86 ${node.y + node.h / 2} C 122 ${node.y + node.h / 2}, 122 ${targetY + 14}, 156 ${targetY + 14}`;
            return (
              <g
                key={node.name}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedFlow({ label: `Inflow · ${node.name}`, amount: node.value })}
              >
                <path
                  d={path}
                  fill="none"
                  stroke="#22c55e"
                  strokeOpacity={selectedFlow?.label.includes(node.name) ? 0.75 : 0.32}
                  strokeWidth={Math.max(4, node.h * 0.65)}
                />
                <rect x="4" y={node.y} width="82" height={node.h} rx="6" fill="#172b22" stroke="#22c55e" strokeOpacity="0.6" />
                <text x="10" y={node.y + node.h / 2 + 3} fill="#e2e8f0" fontSize="9.5" fontWeight="600">
                  {node.name}
                </text>
              </g>
            );
          })}

          {/* Right Expense / Savings Nodes + Flows */}
          {rightPositioned.map((node, i) => {
            const srcY = 22 + (i / Math.max(1, rightPositioned.length)) * 150;
            const path = `M 184 ${srcY + 10} C 216 ${srcY + 10}, 216 ${node.y + node.h / 2}, 250 ${node.y + node.h / 2}`;
            return (
              <g
                key={node.name}
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedFlow({ label: `Outflow · ${node.name}`, amount: node.value })}
              >
                <path
                  d={path}
                  fill="none"
                  stroke={node.color}
                  strokeOpacity={selectedFlow?.label.includes(node.name) ? 0.8 : 0.35}
                  strokeWidth={Math.max(3.5, node.h * 0.65)}
                />
                <rect
                  x="250"
                  y={node.y}
                  width="86"
                  height={node.h}
                  rx="6"
                  fill="#181b25"
                  stroke={node.color}
                  strokeOpacity="0.7"
                />
                <text x="256" y={node.y + node.h / 2 + 3} fill="#e2e8f0" fontSize="9.5" fontWeight="600">
                  {node.name}
                </text>
              </g>
            );
          })}
        </svg>

        <div
          style={{
            marginTop: 6,
            padding: '8px 12px',
            borderRadius: 12,
            background: '#191c26',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
          }}
        >
          <span style={{ color: '#94a3b8' }}>
            {selectedFlow ? selectedFlow.label : 'Tap any flow band to inspect'}
          </span>
          <strong className={privacyBlur ? 'privacy-blur-text' : ''} style={{ color: '#2e6bff' }}>
            {selectedFlow
              ? formatMoney(selectedFlow.amount, baseCurrency, rates, privacyBlur)
              : formatMoney(sankey.savings, baseCurrency, rates, privacyBlur)}
          </strong>
        </div>
      </div>

      {/* 6. Diverging Cash Flow Bar Chart + Scrubbable Net Savings Line */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              6. Diverging Cash Flow
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Touch & scrub across months · Green up = Income, Red down = Expense
            </p>
          </div>
          {activeMonth && (
            <div style={{ textAlign: 'right', fontSize: 11 }}>
              <div style={{ color: '#94a3b8' }}>{activeMonth.label} Net</div>
              <div
                className={privacyBlur ? 'privacy-blur-text' : ''}
                style={{ fontWeight: 700, color: activeMonth.net >= 0 ? '#22c55e' : '#ef4444' }}
              >
                {activeMonth.net >= 0 ? '+' : ''}
                {formatMoney(activeMonth.net, baseCurrency, rates, privacyBlur, true)}
              </div>
            </div>
          )}
        </div>

        <svg
          ref={divergingRef}
          width="100%"
          viewBox="0 0 330 185"
          style={{ touchAction: 'none', cursor: 'ew-resize' }}
          onPointerDown={(e) => handleDivergingTouch(e.clientX)}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handleDivergingTouch(e.clientX);
          }}
        >
          <line x1="12" y1="90" x2="318" y2="90" stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
          {monthlyFlow.map((m, i) => {
            const x = 24 + i * 50;
            const inH = (m.income / maxDiv) * 68;
            const outH = (m.expense / maxDiv) * 68;
            const isSel = scrubIdx === i;
            return (
              <g key={m.label}>
                {isSel && <rect x={x - 10} y="10" width="38" height="156" rx="8" fill="rgba(46,107,255,0.12)" />}
                <rect x={x} y={90 - inH} width="18" height={Math.max(2, inH)} rx="5" fill="#22c55e" fillOpacity="0.88" />
                <rect x={x} y={90} width="18" height={Math.max(2, outH)} rx="5" fill="#ef4444" fillOpacity="0.85" />
                <text x={x + 9} y="176" textAnchor="middle" fill={isSel ? '#ffffff' : '#94a3b8'} fontSize="10">
                  {m.label}
                </text>
              </g>
            );
          })}

          {/* Net Savings Line Overlay */}
          <polyline
            fill="none"
            stroke="#2e6bff"
            strokeWidth="2.5"
            points={monthlyFlow
              .map((m, i) => {
                const x = 33 + i * 50;
                const y = 90 - (m.net / maxDiv) * 65;
                return `${x},${y}`;
              })
              .join(' ')}
          />
          {monthlyFlow.map((m, i) => {
            const x = 33 + i * 50;
            const y = 90 - (m.net / maxDiv) * 65;
            return <circle key={m.label} cx={x} cy={y} r={scrubIdx === i ? 5 : 3.5} fill="#ffffff" stroke="#2e6bff" strokeWidth="2" />;
          })}
        </svg>

        {activeMonth && (
          <div style={{ display: 'flex', justifyContent: 'space-around', fontSize: 11, color: '#cbd5e1', marginTop: 4 }}>
            <span className={privacyBlur ? 'privacy-blur-text' : ''}>
              In: <strong style={{ color: '#22c55e' }}>{formatMoney(activeMonth.income, baseCurrency, rates, privacyBlur, true)}</strong>
            </span>
            <span className={privacyBlur ? 'privacy-blur-text' : ''}>
              Out: <strong style={{ color: '#ef4444' }}>{formatMoney(activeMonth.expense, baseCurrency, rates, privacyBlur, true)}</strong>
            </span>
          </div>
        )}
      </div>

      {/* 7. Waterfall Chart */}
      <div className="card-surface" style={{ padding: 16 }}>
        <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
          7. Balance Waterfall (30 Days)
        </h4>
        <p style={{ margin: '2px 0 10px', fontSize: 11, color: '#94a3b8' }}>
          Starting balance → Additions → Deductions → Ending balance (tap any bar)
        </p>

        <svg width="100%" viewBox="0 0 340 175">
          {waterfallSteps.map((step, i) => {
            const slotW = 320 / waterfallSteps.length;
            const x = 12 + i * slotW;
            const barW = Math.min(30, slotW - 10);
            const range = wfMax - wfMin || 1;
            const toY = (v: number) => 136 - ((v - wfMin) / range) * 116;
            const y1 = toY(Math.max(step.start, step.end));
            const y2 = toY(Math.min(step.start, step.end));
            const color = step.kind === 'base' ? '#2e6bff' : step.kind === 'add' ? '#22c55e' : '#f97316';
            return (
              <g key={step.label} style={{ cursor: 'pointer' }} onClick={() => setWaterfallIdx(i)}>
                <rect
                  x={x}
                  y={y1}
                  width={barW}
                  height={Math.max(4, y2 - y1)}
                  rx="5"
                  fill={color}
                  fillOpacity={waterfallIdx === i ? 1 : 0.82}
                />
                <text x={x + barW / 2} y="158" textAnchor="middle" fill="#94a3b8" fontSize="8.5">
                  {step.label.slice(0, 7)}
                </text>
              </g>
            );
          })}
        </svg>

        {waterfallIdx !== null && waterfallSteps[waterfallIdx] && (
          <div
            style={{
              marginTop: 6,
              padding: '8px 12px',
              borderRadius: 12,
              background: '#191c26',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
            }}
          >
            <span>{waterfallSteps[waterfallIdx].label}</span>
            <strong className={privacyBlur ? 'privacy-blur-text' : ''}>
              {waterfallSteps[waterfallIdx].delta >= 0 ? '+' : ''}
              {formatMoney(waterfallSteps[waterfallIdx].delta, baseCurrency, rates, privacyBlur)}
            </strong>
          </div>
        )}
      </div>
    </div>
  );
};
