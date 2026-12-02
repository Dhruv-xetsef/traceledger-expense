import React, { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { CATEGORY_TREE, type FxRate, type Transaction } from '../../types';
import { formatMoney } from '../../utils/currency';
import { useAndroidBack } from '../../hooks/useAndroidBack';

interface Props {
  expenses: Transaction[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
  onInspectTransactions: (title: string, subtitle: string, txs: Transaction[]) => void;
}

const PALETTE = ['#2e6bff', '#06b6d4', '#8b5cf6', '#f59e0b', '#ec4899', '#10b981', '#6366f1', '#f97316'];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArcSlice(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = Math.min(359.8, endAngle - startAngle);
  const e = startAngle + sweep;
  const p1 = polarToCartesian(cx, cy, rOuter, e);
  const p2 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p3 = polarToCartesian(cx, cy, rInner, startAngle);
  const p4 = polarToCartesian(cx, cy, rInner, e);
  const largeArc = sweep > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const SpendingCharts: React.FC<Props> = ({
  expenses,
  rates,
  baseCurrency,
  privacyBlur,
  onInspectTransactions,
}) => {
  // 1. Drill-down Donut state (synced with Android back button)
  const [donutCat, setDonutCat] = useState<string | null>(null);
  useAndroidBack(donutCat !== null, () => setDonutCat(null), 'chart-donut-drill');

  // 2. Multi-level Sunburst zoom state
  const [sunburstFocus, setSunburstFocus] = useState<{ level: 'root' | 'cat' | 'sub'; cat?: string; sub?: string }>({
    level: 'root',
  });
  useAndroidBack(sunburstFocus.level !== 'root', () => setSunburstFocus({ level: 'root' }), 'chart-sunburst-drill');

  // 3. Treemap zoom state
  const [treemapCat, setTreemapCat] = useState<string | null>(null);
  useAndroidBack(treemapCat !== null, () => setTreemapCat(null), 'chart-treemap-drill');

  // 4. Ranked Bar mode: Merchant vs Tag
  const [rankMode, setRankMode] = useState<'merchant' | 'tag'>('merchant');

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of expenses) {
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.baseAmount);
    }
    return Array.from(map.entries())
      .map(([name, value], i) => ({
        name,
        value,
        color: CATEGORY_TREE[name]?.color ?? PALETTE[i % PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [expenses]);

  const donutSlices = useMemo(() => {
    if (!donutCat) return categoryTotals;
    const map = new Map<string, number>();
    for (const tx of expenses) {
      if (tx.category === donutCat) {
        map.set(tx.subcategory, (map.get(tx.subcategory) ?? 0) + tx.baseAmount);
      }
    }
    return Array.from(map.entries())
      .map(([name, value], i) => ({
        name,
        value,
        color: PALETTE[i % PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [donutCat, categoryTotals, expenses]);

  const donutTotal = donutSlices.reduce((s, d) => s + d.value, 0) || 1;

  // Sunburst ring calculations
  const sunburstRings = useMemo(() => {
    const filtered = expenses.filter((tx) => {
      if (sunburstFocus.level === 'cat' && sunburstFocus.cat) return tx.category === sunburstFocus.cat;
      if (sunburstFocus.level === 'sub' && sunburstFocus.cat && sunburstFocus.sub) {
        return tx.category === sunburstFocus.cat && tx.subcategory === sunburstFocus.sub;
      }
      return true;
    });
    const total = filtered.reduce((s, t) => s + t.baseAmount, 0) || 1;

    const catMap = new Map<string, { value: number; subs: Map<string, { value: number; merch: Map<string, number> }> }>();
    for (const tx of filtered) {
      if (!catMap.has(tx.category)) catMap.set(tx.category, { value: 0, subs: new Map() });
      const c = catMap.get(tx.category)!;
      c.value += tx.baseAmount;
      if (!c.subs.has(tx.subcategory)) c.subs.set(tx.subcategory, { value: 0, merch: new Map() });
      const sub = c.subs.get(tx.subcategory)!;
      sub.value += tx.baseAmount;
      sub.merch.set(tx.merchant, (sub.merch.get(tx.merchant) ?? 0) + tx.baseAmount);
    }

    const arcs: Array<{
      id: string;
      ring: 1 | 2 | 3;
      label: string;
      cat: string;
      sub?: string;
      value: number;
      start: number;
      end: number;
      color: string;
    }> = [];

    let curCatAngle = 0;
    let cIdx = 0;
    for (const [cat, cData] of catMap.entries()) {
      const catSpan = (cData.value / total) * 360;
      const catColor = CATEGORY_TREE[cat]?.color ?? PALETTE[cIdx % PALETTE.length];
      arcs.push({
        id: `c_${cat}`,
        ring: 1,
        label: cat,
        cat,
        value: cData.value,
        start: curCatAngle,
        end: curCatAngle + catSpan,
        color: catColor,
      });

      let curSubAngle = curCatAngle;
      let sIdx = 0;
      for (const [sub, sData] of cData.subs.entries()) {
        const subSpan = (sData.value / total) * 360;
        const subColor = PALETTE[(cIdx + sIdx + 1) % PALETTE.length];
        arcs.push({
          id: `s_${cat}_${sub}`,
          ring: 2,
          label: sub,
          cat,
          sub,
          value: sData.value,
          start: curSubAngle,
          end: curSubAngle + subSpan,
          color: subColor,
        });

        let curMerchAngle = curSubAngle;
        for (const [merch, mVal] of sData.merch.entries()) {
          const mSpan = (mVal / total) * 360;
          if (mSpan > 4) {
            arcs.push({
              id: `m_${cat}_${sub}_${merch}`,
              ring: 3,
              label: merch,
              cat,
              sub,
              value: mVal,
              start: curMerchAngle,
              end: curMerchAngle + mSpan,
              color: subColor,
            });
          }
          curMerchAngle += mSpan;
        }
        curSubAngle += subSpan;
        sIdx++;
      }
      curCatAngle += catSpan;
      cIdx++;
    }

    return { arcs, total };
  }, [expenses, sunburstFocus]);

  // Treemap blocks
  const treemapItems = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of expenses) {
      if (treemapCat) {
        if (tx.category === treemapCat) {
          map.set(tx.subcategory, (map.get(tx.subcategory) ?? 0) + tx.baseAmount);
        }
      } else {
        map.set(tx.category, (map.get(tx.category) ?? 0) + tx.baseAmount);
      }
    }
    const items = Array.from(map.entries())
      .map(([name, value], i) => ({
        name,
        value,
        color: (!treemapCat ? CATEGORY_TREE[name]?.color : undefined) ?? PALETTE[i % PALETTE.length],
      }))
      .sort((a, b) => b.value - a.value);
    const total = items.reduce((s, x) => s + x.value, 0) || 1;
    return { items, total };
  }, [expenses, treemapCat]);

  // Top Merchants / Tags
  const rankedItems = useMemo(() => {
    const map = new Map<string, { value: number; count: number; txs: Transaction[] }>();
    for (const tx of expenses) {
      if (rankMode === 'merchant') {
        const cur = map.get(tx.merchant) ?? { value: 0, count: 0, txs: [] };
        cur.value += tx.baseAmount;
        cur.count += 1;
        cur.txs.push(tx);
        map.set(tx.merchant, cur);
      } else {
        const tags = tx.tags.length > 0 ? tx.tags : [tx.subcategory.toLowerCase()];
        for (const tag of tags) {
          const cur = map.get(tag) ?? { value: 0, count: 0, txs: [] };
          cur.value += tx.baseAmount;
          cur.count += 1;
          cur.txs.push(tx);
          map.set(tag, cur);
        }
      }
    }
    return Array.from(map.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [expenses, rankMode]);

  const maxRankVal = rankedItems[0]?.value || 1;

  // Render helper for Donut angles
  let accAngle = 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. Drill-Down Donut Chart */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              1. Drill-Down Donut {donutCat ? `· ${donutCat}` : ''}
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              {donutCat ? 'Tap center or slice to inspect' : 'Tap any category slice to morph into subcategories'}
            </p>
          </div>
          {donutCat && (
            <button
              type="button"
              onClick={() => setDonutCat(null)}
              className="btn-secondary"
              style={{ minHeight: 36, padding: '0 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <ChevronLeft size={14} /> All
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <svg width="168" height="168" viewBox="0 0 180 180" style={{ flexShrink: 0, margin: '0 auto' }}>
            {donutSlices.map((s) => {
              const span = (s.value / donutTotal) * 360;
              const start = accAngle;
              accAngle += span;
              return (
                <path
                  key={s.name}
                  d={describeArcSlice(90, 90, 50, 82, start + 0.8, start + span - 0.8)}
                  fill={s.color}
                  style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                  onClick={() => {
                    if (!donutCat) {
                      setDonutCat(s.name);
                    } else {
                      const matched = expenses.filter(
                        (t) => t.category === donutCat && t.subcategory === s.name
                      );
                      onInspectTransactions(`${donutCat} · ${s.name}`, 'Subcategory transactions', matched);
                    }
                  }}
                />
              );
            })}
            <circle
              cx="90"
              cy="90"
              r="46"
              fill="#11131a"
              style={{ cursor: donutCat ? 'pointer' : 'default' }}
              onClick={() => donutCat && setDonutCat(null)}
            />
            <text x="90" y="84" textAnchor="middle" fill="#94a3b8" fontSize="10">
              {donutCat ?? 'Total Spend'}
            </text>
            <text x="90" y="102" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="700">
              {formatMoney(donutTotal, baseCurrency, rates, privacyBlur, true)}
            </text>
          </svg>

          <div style={{ flex: 1, minWidth: 150, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {donutSlices.slice(0, 6).map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => {
                  if (!donutCat) setDonutCat(s.name);
                  else {
                    onInspectTransactions(
                      `${donutCat} · ${s.name}`,
                      'Subcategory transactions',
                      expenses.filter((t) => t.category === donutCat && t.subcategory === s.name)
                    );
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#191c26',
                  border: '1px solid rgba(255,255,255,0.05)',
                  borderRadius: 12,
                  padding: '8px 10px',
                  color: '#f8fafc',
                  fontSize: 12,
                  cursor: 'pointer',
                  minHeight: 38,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: s.color }} />
                  {s.name}
                </span>
                <span className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontWeight: 600 }}>
                  {formatMoney(s.value, baseCurrency, rates, privacyBlur, true)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Multi-Level Sunburst Chart */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              2. Multi-Level Sunburst
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Rings: Category → Subcategory → Merchant (tap ring to zoom)
            </p>
          </div>
          {sunburstFocus.level !== 'root' && (
            <button
              type="button"
              onClick={() => setSunburstFocus({ level: 'root' })}
              className="btn-secondary"
              style={{ minHeight: 36, padding: '0 10px', fontSize: 12 }}
            >
              Reset
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg width="240" height="240" viewBox="0 0 240 240">
            {sunburstRings.arcs.map((arc) => {
              const rIn = arc.ring === 1 ? 38 : arc.ring === 2 ? 66 : 94;
              const rOut = arc.ring === 1 ? 63 : arc.ring === 2 ? 91 : 114;
              const opacity = arc.ring === 1 ? 0.95 : arc.ring === 2 ? 0.78 : 0.56;
              return (
                <path
                  key={arc.id}
                  d={describeArcSlice(120, 120, rIn, rOut, arc.start + 0.6, arc.end - 0.6)}
                  fill={arc.color}
                  fillOpacity={opacity}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    if (arc.ring === 1) {
                      setSunburstFocus({ level: 'cat', cat: arc.cat });
                    } else if (arc.ring === 2 && arc.sub) {
                      setSunburstFocus({ level: 'sub', cat: arc.cat, sub: arc.sub });
                    } else {
                      onInspectTransactions(
                        arc.label,
                        `${arc.cat} · ${arc.sub ?? ''}`,
                        expenses.filter((t) => t.merchant === arc.label)
                      );
                    }
                  }}
                />
              );
            })}
            <circle
              cx="120"
              cy="120"
              r="34"
              fill="#11131a"
              onClick={() => setSunburstFocus({ level: 'root' })}
              style={{ cursor: 'pointer' }}
            />
            <text x="120" y="116" textAnchor="middle" fill="#94a3b8" fontSize="9">
              {sunburstFocus.sub ?? sunburstFocus.cat ?? 'All Rings'}
            </text>
            <text x="120" y="131" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
              {formatMoney(sunburstRings.total, baseCurrency, rates, privacyBlur, true)}
            </text>
          </svg>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
            Focus:{' '}
            <strong style={{ color: '#e2e8f0' }}>
              {sunburstFocus.level === 'root'
                ? 'All Categories'
                : sunburstFocus.level === 'cat'
                  ? sunburstFocus.cat
                  : `${sunburstFocus.cat} → ${sunburstFocus.sub}`}
            </strong>
          </div>
        </div>
      </div>

      {/* 3. Interactive Treemap */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              3. Interactive Treemap {treemapCat ? `· ${treemapCat}` : ''}
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Proportional blocks sized by spend · tap to zoom
            </p>
          </div>
          {treemapCat && (
            <button
              type="button"
              onClick={() => setTreemapCat(null)}
              className="btn-secondary"
              style={{ minHeight: 36, padding: '0 10px', fontSize: 12 }}
            >
              Zoom Out
            </button>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            minHeight: 168,
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          {treemapItems.items.map((item) => {
            const pct = (item.value / treemapItems.total) * 100;
            const flexBasis = `${Math.max(18, Math.min(100, pct * 1.45))}%`;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => {
                  if (!treemapCat) setTreemapCat(item.name);
                  else {
                    onInspectTransactions(
                      `${treemapCat} · ${item.name}`,
                      'Treemap drill-down',
                      expenses.filter((t) => t.category === treemapCat && t.subcategory === item.name)
                    );
                  }
                }}
                style={{
                  flex: `1 1 ${flexBasis}`,
                  minHeight: pct > 22 ? 84 : 62,
                  background: `${item.color}2e`,
                  border: `1px solid ${item.color}88`,
                  borderRadius: 12,
                  padding: '8px 10px',
                  color: '#f8fafc',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700 }}>{item.name}</span>
                <span style={{ fontSize: 11, color: '#cbd5e1' }} className={privacyBlur ? 'privacy-blur-text' : ''}>
                  {formatMoney(item.value, baseCurrency, rates, privacyBlur, true)} ({pct.toFixed(0)}%)
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Horizontal Ranked Bar Chart (Top Merchants / Tags) */}
      <div className="card-surface" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <h4 className="font-display" style={{ margin: 0, fontSize: 15 }}>
              4. Top {rankMode === 'merchant' ? 'Merchants' : 'Tags'}
            </h4>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#94a3b8' }}>
              Tap any bar to view all past transactions
            </p>
          </div>
          <div style={{ display: 'flex', gap: 4, background: '#0e1017', padding: 3, borderRadius: 12 }}>
            {(['merchant', 'tag'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setRankMode(m)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 9,
                  border: 'none',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: rankMode === m ? '#2e6bff' : 'transparent',
                  color: rankMode === m ? '#fff' : '#94a3b8',
                }}
              >
                {m === 'merchant' ? 'Merchants' : 'Tags'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rankedItems.map((item, idx) => (
            <button
              key={item.name}
              type="button"
              onClick={() =>
                onInspectTransactions(
                  rankMode === 'merchant' ? item.name : `#${item.name}`,
                  `${item.count} past transactions`,
                  item.txs
                )
              }
              style={{
                background: '#181a24',
                border: '1px solid rgba(255,255,255,0.05)',
                borderRadius: 14,
                padding: '8px 12px',
                color: '#f8fafc',
                textAlign: 'left',
                cursor: 'pointer',
                minHeight: 48,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6 }}>
                <span style={{ fontWeight: 600 }}>
                  {idx + 1}. {rankMode === 'tag' ? `#${item.name}` : item.name}
                </span>
                <span className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontWeight: 700 }}>
                  {formatMoney(item.value, baseCurrency, rates, privacyBlur)}
                </span>
              </div>
              <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${(item.value / maxRankVal) * 100}%`,
                    background: PALETTE[idx % PALETTE.length],
                    borderRadius: 99,
                  }}
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
