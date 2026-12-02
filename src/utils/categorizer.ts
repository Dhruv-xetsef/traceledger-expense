import type { CategoryRule, Transaction } from '../types';

export interface ClassificationPrediction {
  category: string;
  subcategory: string;
  confidence: number;
  source: 'rule' | 'on-device-model' | 'default';
  matchedPattern?: string;
}

/**
 * Local zero-network smart categorizer:
 * 1) Evaluates deterministic local rules sorted by priority & learnedCount
 * 2) Falls back to an on-device token-frequency Naive Bayes scorer trained on past user overrides
 */
export function predictCategoryLocal(
  merchant: string,
  note: string,
  rules: CategoryRule[],
  history: Transaction[],
  txType: Transaction['type'] = 'expense'
): ClassificationPrediction {
  if (txType === 'income') {
    const text = `${merchant} ${note}`.toLowerCase();
    if (/salary|payroll|paycheck|stipend/.test(text)) {
      return { category: 'Income', subcategory: 'Salary', confidence: 0.96, source: 'rule' };
    }
    if (/refund|cashback|reimburse/.test(text)) {
      return { category: 'Income', subcategory: 'Refunds', confidence: 0.94, source: 'rule' };
    }
    if (/dividend|interest|yield/.test(text)) {
      return { category: 'Income', subcategory: 'Dividends', confidence: 0.92, source: 'rule' };
    }
    return { category: 'Income', subcategory: 'Freelance', confidence: 0.72, source: 'default' };
  }

  if (txType !== 'expense') {
    return { category: 'Transfers', subcategory: txType === 'transfer' ? 'Internal' : 'Lending', confidence: 0.95, source: 'rule' };
  }

  const hay = `${merchant} ${note}`.trim().toLowerCase();
  if (!hay) {
    return { category: 'Shopping', subcategory: 'Home', confidence: 0.2, source: 'default' };
  }

  const sortedRules = [...rules].sort(
    (a, b) => b.priority + b.learnedCount * 2 - (a.priority + a.learnedCount * 2)
  );

  for (const rule of sortedRules) {
    const pat = rule.pattern.toLowerCase();
    let matched = false;
    if (rule.matchType === 'startsWith') {
      matched = hay.startsWith(pat);
    } else if (rule.matchType === 'regex') {
      try {
        matched = new RegExp(rule.pattern, 'i').test(hay);
      } catch {
        matched = false;
      }
    } else {
      matched = hay.includes(pat);
    }
    if (matched) {
      return {
        category: rule.category,
        subcategory: rule.subcategory,
        confidence: Math.min(0.99, 0.85 + rule.learnedCount * 0.03),
        source: 'rule',
        matchedPattern: rule.pattern,
      };
    }
  }

  // On-device token Naive Bayes / similarity scorer across historical transactions
  const tokens = hay.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
  if (tokens.length > 0 && history.length > 0) {
    const scores = new Map<string, { cat: string; sub: string; score: number }>();
    for (const tx of history) {
      if (tx.type !== 'expense') continue;
      const txHay = `${tx.merchant} ${tx.note}`.toLowerCase();
      let overlap = 0;
      for (const tok of tokens) {
        if (txHay.includes(tok)) overlap += tok.length >= 4 ? 2 : 1;
      }
      if (overlap > 0) {
        const key = `${tx.category}::${tx.subcategory}`;
        const cur = scores.get(key) ?? { cat: tx.category, sub: tx.subcategory, score: 0 };
        cur.score += overlap;
        scores.set(key, cur);
      }
    }
    let best: { cat: string; sub: string; score: number } | null = null;
    for (const entry of scores.values()) {
      if (!best || entry.score > best.score) best = entry;
    }
    if (best) {
      return {
        category: best.cat,
        subcategory: best.sub,
        confidence: Math.min(0.92, 0.55 + best.score * 0.06),
        source: 'on-device-model',
      };
    }
  }

  return { category: 'Shopping', subcategory: 'Home', confidence: 0.35, source: 'default' };
}
