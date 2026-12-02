import React, { useMemo, useRef, useState } from 'react';
import { CATEGORY_TREE, type FxRate, type Transaction } from '../../types';
import { formatMoney } from '../../utils/currency';

interface Props {
  expenses: Transaction[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
  onInspectTransactions: (title: string, subtitle: string, txs: Transaction[], enableOutlierToggle?: boolean) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_SLOTS = ['Morning', 'Afternoon', 'Evening', 'Late'];

export const BehavioralCharts: React.FC<Props> = ({
  expenses,
  rates,
  baseCurrency,
  privacyBlur,
  onInspectTransactions,
}) => {
  // 11. Calendar Spend Heatmap
  const [zeroSpendOnly, setZeroSpendOnly] = useState(false);
  // 12. Stacked Bar + Moving Average + Zoom window (months)
  const [granularity, setGranularity] = useState<'monthly' | 'weekly'>('monthly');
  const [zoomCount, setZoomCount] = useState<number>(6);
  const [hiddenCats, setHiddenCats] = useState<Record<string, boolean>>({});
  const pinchDistRef = useRef<number | null>(null);
  // 13. Day-of-Week & Time-of-Day mode
  const [behaviorMode, setBehaviorMode] = useState<'heatmap' | 'radar'>('heatmap');
  // 14. Outlier Scatter state
  const [selectedOutlierId, setSelectedOutlierId] = useState<string | null>(null);

  // 11. Build 12-week (84 days) GitHub-style daily grid
  const calendarDays = useMemo(() => {
    const byDate = new Map<string, { total: number; txs: Transaction[] }>();
    for (const tx of expenses) {
      const day = tx.timestamp.slice(0, 10);
      const cur = byDate.get(day) ?? { total: 0, txs: [] };
      cur.total += tx.baseAmount;
      cur.txs.push(tx);
      byDate.set(day, cur);
    }

    const days: Array<{ date: string; total: number; txs: Transaction[] }> = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const info = byDate.get(key) ?? { total: 0, txs: [] };
      days.push({ date: key, total: info.total, txs: info.txs });
    }
    const maxDay = Math.max(1, ...days.map((d) => d.total));
    let longestStreak = 0;
    let curStreak = 0;
    for (const d of days) {
      if (d.total === 0) {
        curStreak++;
        if (curStreak > longestStreak) longestStreak = curStreak;
      } else {
        curStreak = 0;
      }
    }
    return { days, maxDay, longestStreak };
  }, [expenses]);

  // 12. Stacked Bar + Moving Average
  const stackedData = useMemo(() => {
    const cats = Object.keys(CATEGORY_TREE).filter((c) => c !== 'Income' && c !== 'Transfers');
    const bucketMap = new Map<string, Record<string, number>>();
    const now = new Date();

    if (granularity === 'monthly') {
      for (let i = zoomCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        bucketMap.set(key, {});
      }
      for (const tx of expenses) {
        const key = tx.timestamp.slice(0, 7);
        const b = bucketMap.get(key);
        if (!b || hiddenCats[tx.category]) continue;
        b[tx.category] = (b[tx.category] ?? 0) + tx.baseAmount;
      }
    } else {
      for (let i = zoomCount - 1; i >= 0; i--) {
        bucketMap.set(`W-${i}`, {});
      }
      for (const tx of expenses) {
        const diffDays = Math.floor((Date.now() - new Date(tx.timestamp).getTime()) / 86400000);
        const w = Math.floor(diffDays / 7);
        if (w >= 0 && w < zoomCount && !hiddenCats[tx.category]) {
          const b = bucketMap.get(`W-${w}`)!;
          b[tx.category] = (b[tx.category] ?? 0) + tx.baseAmount;
        }
      }
    }

    const bars = Array.from(bucketMap.entries()).map(([label, stacks]) => {
      const total = Object.values(stacks).reduce((s, v) => s + v, 0);
      return { label: label.length === 7 ? label.slice(5) : label, stacks, total };
    });

    const ma = bars.map((_, i) => {
      const slice = bars.slice(Math.max(0, i - 2), i + 1);
      return slice.reduce((s, x) => s + x.total, 0) / slice.length;
    });
    const maxStack = Math.max(1, ...bars.map((b) => b.total));
    return { bars, ma, maxStack, cats };
  }, [expenses, granularity, zoomCount, hiddenCats]);

  // 13. Day-of-Week x Time-of-Day Matrix & Radar
  const behavior = useMemo(() => {
    const matrix: number[][] = Array.from({ length: 7 }, () => [0, 0, 0, 0]);
    const dayTotals = new Array(7).fill(0);
    for (const tx of expenses) {
      const dt = new Date(tx.timestamp);
      const dow = dt.getDay();
      const hr = dt.getHours();
      const slot = hr < 12 ? 0 : hr < 17 ? 1 : hr < 21 ? 2 : 3;
      matrix[dow][slot] += tx.baseAmount;
      dayTotals[dow] += tx.baseAmount;
    }
    const maxCell = Math.max(1, ...matrix.flat());
    const maxDayTotal = Math.max(1, ...dayTotals);
    return { matrix, dayTotals, maxCell, maxDayTotal };
  }, [expenses]);

  // 14. Scatter / Bubble Plot (Outlier Detector)
  const scatter = useMemo(() => {
    const sorted = [...expenses]
      .filter((t) => (Date.now() - new Date(t.timestamp).getTime()) / 86400000 <= 90)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const included = sorted.filter((t) => !t.excludeFromOutliers);
    const mean = included.reduce((s, t) => s + t.baseAmount, 0) / Math.max(1, included.length);
    const variance =
      included.reduce((s, t) => s + Math.pow(t.baseAmount - mean, 2), 0) / Math.max(1, included.length);
    const threshold = mean + Math.sqrt(variance) * 1.4;
    const maxAmt = Math.max(100, ...sorted.map((t) => t.baseAmount));
    return { points: sorted, threshold, maxAmt, mean };
  }, [expenses]);

  const activeOutlier = scatter.points.find((p) => p.id === selectedOutlierId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 11. Calendar Spend Heatmap */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              11. Calendar Spend Heatmap
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Best zero-spend streak: {calendarDays.longestStreak} days · Tap any cell
            </p>
          </div>
          <button
            type="button"
            onClick={() => setZeroSpendOnly((v) => !v)}
            style={{
              padding: '6px 10px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.1)',
              background: zeroSpendOnly ? '#22c55e' : '#181a24',
              color: zeroSpendOnly ? '#0b0c10' : '#cbd5e1',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {zeroSpendOnly ? 'Showing Zero-Spend' : 'Zero-Spend Streaks'}
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(12, 1fr)',
            gap: 4,
          }}
        >
          {calendarDays.days.map((d) => {
            const intensity = d.total / calendarDays.maxDay;
            let bg = '#1b1f2b';
            if (zeroSpendOnly) {
              bg = d.total === 0 ? '#22c55e' : '#151720';
            } else if (d.total > 0) {
              bg =
                intensity > 0.65
                  ? '#2e6bff'
                  : intensity > 0.3
                    ? 'rgba(46, 107, 255, 0.62)'
                    : 'rgba(46, 107, 255, 0.28)';
            }
            return (
              <button
                key={d.date}
                type="button"
                aria-label={`${d.date}: ${d.total}`}
                onClick={() =>
                  onInspectTransactions(
                    d.date,
                    d.total === 0 ? 'Zero-spend day!' : `${d.txs.length} transactions`,
                    d.txs
                  )
                }
                style={{
                  aspectRatio: '1 / 1',
                  borderRadius: 4,
                  border: 'none',
                  background: bg,
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* 12. Stacked Bar Chart with Moving Average + Pinch/Slider Zoom */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              12. Stacked Spend & Moving Avg
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Pinch or slide zoom ({zoomCount} {granularity === 'monthly' ? 'months' : 'weeks'}) · Tap legend to toggle
            </p>
          </div>
          <div style={{ display: 'flex', gap: 4, background: '#0e1017', padding: 3, borderRadius: 10 }}>
            {(['monthly', 'weekly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                style={{
                  padding: '5px 8px',
                  borderRadius: 8,
                  border: 'none',
                  fontSize: 11,
                  background: granularity === g ? '#2e6bff' : 'transparent',
                  color: granularity === g ? '#fff' : '#94a3b8',
                  cursor: 'pointer',
                }}
              >
                {g === 'monthly' ? 'Mo' : 'Wk'}
              </button>
            ))}
          </div>
        </div>

        <svg
          width="100%"
          viewBox="0 0 330 165"
          onTouchMove={(e) => {
            if (e.touches.length === 2) {
              const dist = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
              );
              if (pinchDistRef.current !== null) {
                if (dist > pinchDistRef.current + 18) setZoomCount((z) => Math.max(3, z - 1));
                else if (dist < pinchDistRef.current - 18) setZoomCount((z) => Math.min(12, z + 1));
              }
              pinchDistRef.current = dist;
            }
          }}
          onTouchEnd={() => {
            pinchDistRef.current = null;
          }}
        >
          {stackedData.bars.map((bar, i) => {
            const slotW = 310 / stackedData.bars.length;
            const barW = Math.min(28, slotW * 0.65);
            const x = 14 + i * slotW + (slotW - barW) / 2;
            let curY = 140;
            return (
              <g key={bar.label + i}>
                {stackedData.cats.map((cat) => {
                  const val = bar.stacks[cat] ?? 0;
                  if (val <= 0) return null;
                  const h = (val / stackedData.maxStack) * 120;
                  curY -= h;
                  return (
                    <rect
                      key={cat}
                      x={x}
                      y={curY}
                      width={barW}
                      height={h}
                      fill={CATEGORY_TREE[cat]?.color ?? '#3b82f6'}
                    />
                  );
                })}
                <text x={x + barW / 2} y="156" textAnchor="middle" fill="#94a3b8" fontSize="9.5">
                  {bar.label}
                </text>
              </g>
            );
          })}
          {/* Moving Average Line */}
          <polyline
            fill="none"
            stroke="#f8fafc"
            strokeWidth="2"
            strokeDasharray="3 2"
            points={stackedData.ma
              .map((v, i) => {
                const slotW = 310 / stackedData.bars.length;
                const x = 14 + i * slotW + slotW / 2;
                const y = 140 - (v / stackedData.maxStack) * 120;
                return `${x},${y}`;
              })
              .join(' ')}
          />
        </svg>

        <input
          type="range"
          min={3}
          max={12}
          value={zoomCount}
          aria-label="Zoom timeline range"
          onChange={(e) => setZoomCount(Number(e.target.value))}
          style={{ width: '100%', accentColor: '#2e6bff', marginTop: 4 }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {stackedData.cats.map((cat) => {
            const off = Boolean(hiddenCats[cat]);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setHiddenCats((prev) => ({ ...prev, [cat]: !prev[cat] }))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 8px',
                  borderRadius: 99,
                  fontSize: 11,
                  border: '1px solid rgba(255,255,255,0.09)',
                  background: off ? '#101218' : '#1b1f2c',
                  color: off ? '#64748b' : '#e2e8f0',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: off ? '#475569' : CATEGORY_TREE[cat]?.color,
                  }}
                />
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* 13. Day-of-Week & Time-of-Day Heatmap / Radar Chart */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              13. Behavioral Rhythm
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Weekday lunch vs Friday night splurges
            </p>
          </div>
          <div style={{ display: 'flex', gap: 4, background: '#0e1017', padding: 3, borderRadius: 10 }}>
            {(['heatmap', 'radar'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setBehaviorMode(m)}
                style={{
                  padding: '5px 9px',
                  borderRadius: 8,
                  border: 'none',
                  fontSize: 11,
                  background: behaviorMode === m ? '#2e6bff' : 'transparent',
                  color: behaviorMode === m ? '#fff' : '#94a3b8',
                  cursor: 'pointer',
                }}
              >
                {m === 'heatmap' ? 'Matrix' : 'Radar'}
              </button>
            ))}
          </div>
        </div>

        {behaviorMode === 'heatmap' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '44px repeat(4, 1fr)', gap: 4, fontSize: 10, color: '#94a3b8' }}>
              <div />
              {TIME_SLOTS.map((s) => (
                <div key={s} style={{ textAlign: 'center' }}>{s}</div>
              ))}
            </div>
            {WEEKDAYS.map((day, dIdx) => (
              <div key={day} style={{ display: 'grid', gridTemplateColumns: '44px repeat(4, 1fr)', gap: 4, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: '#cbd5e1' }}>{day}</span>
                {behavior.matrix[dIdx].map((val, sIdx) => {
                  const alpha = val === 0 ? 0.05 : 0.2 + (val / behavior.maxCell) * 0.78;
                  return (
                    <div
                      key={sIdx}
                      title={`${day} ${TIME_SLOTS[sIdx]}: ${val.toFixed(0)}`}
                      style={{
                        height: 24,
                        borderRadius: 6,
                        background: `rgba(46, 107, 255, ${alpha.toFixed(2)})`,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 10,
                        color: val > 0 ? '#f8fafc' : 'transparent',
                      }}
                    >
                      {val > 0 ? (privacyBlur ? '••' : `$${Math.round(val)}`) : ''}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <svg width="230" height="210" viewBox="0 0 220 200" style={{ display: 'block', margin: '0 auto' }}>
            {[0.33, 0.66, 1].map((r) => (
              <polygon
                key={r}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                points={WEEKDAYS.map((_, i) => {
                  const ang = ((i / 7) * 360 - 90) * (Math.PI / 180);
                  return `${110 + Math.cos(ang) * 72 * r},${102 + Math.sin(ang) * 72 * r}`;
                }).join(' ')}
              />
            ))}
            <polygon
              fill="rgba(46,107,255,0.34)"
              stroke="#2e6bff"
              strokeWidth="2.2"
              points={WEEKDAYS.map((_, i) => {
                const ang = ((i / 7) * 360 - 90) * (Math.PI / 180);
                const r = 12 + (behavior.dayTotals[i] / behavior.maxDayTotal) * 60;
                return `${110 + Math.cos(ang) * r},${102 + Math.sin(ang) * r}`;
              }).join(' ')}
            />
            {WEEKDAYS.map((day, i) => {
              const ang = ((i / 7) * 360 - 90) * (Math.PI / 180);
              return (
                <text
                  key={day}
                  x={110 + Math.cos(ang) * 86}
                  y={105 + Math.sin(ang) * 86}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="10"
                >
                  {day}
                </text>
              );
            })}
          </svg>
        )}
      </div>

      {/* 14. Scatter / Bubble Plot (Outlier Detector) */}
      <div className="card-surface" style={{ padding: 16 }}>
        <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
          14. Outlier Detector Scatter Plot
        </h4>
        <p style={{ margin: '2px 0 8px', fontSize: 11, color: '#94a3b8' }}>
          Red bubbles = Unusual one-off expenses above threshold · Tap any bubble to inspect/exclude
        </p>

        <svg width="100%" viewBox="0 0 330 165">
          {/* Threshold dashed line */}
          {(() => {
            const ty = 142 - (scatter.threshold / scatter.maxAmt) * 120;
            return (
              <line
                x1="12"
                y1={Math.max(14, ty)}
                x2="318"
                y2={Math.max(14, ty)}
                stroke="#f59e0b"
                strokeDasharray="4 3"
                strokeWidth="1.2"
              />
            );
          })()}

          {scatter.points.map((tx, idx) => {
            const x = 18 + (idx / Math.max(1, scatter.points.length - 1)) * 294;
            const y = 142 - (tx.baseAmount / scatter.maxAmt) * 120;
            const isOutlier = tx.baseAmount >= scatter.threshold;
            const r = isOutlier ? 8.5 : 5;
            return (
              <circle
                key={tx.id}
                cx={x}
                cy={y}
                r={r}
                fill={tx.excludeFromOutliers ? '#475569' : isOutlier ? '#ef4444' : '#2e6bff'}
                fillOpacity={tx.excludeFromOutliers ? 0.5 : 0.85}
                stroke={selectedOutlierId === tx.id ? '#ffffff' : 'none'}
                strokeWidth="2"
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  setSelectedOutlierId(tx.id);
                  onInspectTransactions(tx.merchant, 'Outlier inspection', [tx], true);
                }}
              />
            );
          })}
        </svg>

        <div style={{ fontSize: 11, color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
          <span className={privacyBlur ? 'privacy-blur-text' : ''}>
            Baseline avg: {formatMoney(scatter.mean, baseCurrency, rates, privacyBlur)}
          </span>
          <span>
            {activeOutlier ? `Selected: ${activeOutlier.merchant}` : 'Tap bubble to inspect or exclude'}
          </span>
        </div>
      </div>
    </div>
  );
};
