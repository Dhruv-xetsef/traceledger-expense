import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Users, X, Repeat, Receipt } from 'lucide-react';
import {
  CATEGORY_TREE,
  type Account,
  type CategoryRule,
  type Contact,
  type FxRate,
  type SplitShare,
  type Transaction,
  type TransactionType,
} from '../types';
import { db, recordTransaction, uid } from '../db/database';
import { predictCategoryLocal } from '../utils/categorizer';
import { formatMoney, getFxMultiplier } from '../utils/currency';
import { useAndroidBack } from '../hooks/useAndroidBack';

interface QuickAddSheetProps {
  initialMode?: 'expense' | 'income' | 'transfer' | 'lend' | 'borrow' | 'recurring';
  accounts: Account[];
  contacts: Contact[];
  rules: CategoryRule[];
  transactions: Transaction[];
  rates: FxRate[];
  baseCurrency: string;
  onClose: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  initialMode = 'expense',
  accounts,
  contacts,
  rules,
  transactions,
  rates,
  baseCurrency,
  onClose,
}) => {
  useAndroidBack(true, onClose, 'quick-add-sheet');

  const [mode, setMode] = useState<'expense' | 'income' | 'transfer' | 'lend' | 'borrow' | 'recurring'>(initialMode);
  const [amountStr, setAmountStr] = useState('');
  const [currency, setCurrency] = useState(accounts[0]?.currency ?? baseCurrency);
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? accounts[0]?.id ?? '');
  const [contactId, setContactId] = useState(contacts[0]?.id ?? '');
  const [category, setCategory] = useState('Food');
  const [subcategory, setSubcategory] = useState('Dining');
  const [categoryOverridden, setCategoryOverridden] = useState(false);
  const [learnOverrideRule, setLearnOverrideRule] = useState(true);
  const [tagsText, setTagsText] = useState('');
  const [note, setNote] = useState('');
  const [isTaxDeductible, setIsTaxDeductible] = useState(false);
  const [isReimbursable, setIsReimbursable] = useState(false);

  // Split expense state
  const [enableSplit, setEnableSplit] = useState(false);
  const [splitContactIds, setSplitContactIds] = useState<string[]>([]);

  // Recurring cadence
  const [cadence, setCadence] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState(new Date().getDate());

  const prediction = useMemo(() => {
    const tType: TransactionType =
      mode === 'income' ? 'income' : mode === 'transfer' ? 'transfer' : mode === 'lend' ? 'lend' : mode === 'borrow' ? 'borrow' : 'expense';
    return predictCategoryLocal(merchant, note, rules, transactions, tType);
  }, [merchant, note, rules, transactions, mode]);

  useEffect(() => {
    if (!categoryOverridden && (merchant.trim() || note.trim())) {
      setCategory(prediction.category);
      setSubcategory(prediction.subcategory);
    }
  }, [prediction, categoryOverridden, merchant, note]);

  const numericAmount = parseFloat(amountStr) || 0;
  const fxToBase = getFxMultiplier(currency, baseCurrency, rates);
  const baseConverted = Math.round(numericAmount * fxToBase * 100) / 100;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0 || !accountId) return;

    const nowIso = new Date().toISOString();

    if (mode === 'recurring') {
      await db.recurringBills.put({
        id: uid('rec'),
        name: merchant.trim() || 'Recurring Bill',
        merchant: merchant.trim() || 'Subscription',
        amount: numericAmount,
        currency,
        category,
        subcategory,
        accountId,
        cadence,
        dayOfMonth,
        nextDueDate: nowIso.slice(0, 10),
        active: true,
      });
    }

    const txType: TransactionType =
      mode === 'income'
        ? 'income'
        : mode === 'transfer'
          ? 'transfer'
          : mode === 'lend'
            ? 'lend'
            : mode === 'borrow'
              ? 'borrow'
              : 'expense';

    let splits: SplitShare[] | undefined;
    if (enableSplit && splitContactIds.length > 0 && txType === 'expense') {
      const share = Math.round((numericAmount / (splitContactIds.length + 1)) * 100) / 100;
      splits = splitContactIds.map((cid) => ({
        contactId: cid,
        name: contacts.find((c) => c.id === cid)?.name ?? 'Friend',
        amount: share,
        settled: false,
      }));
    }

    const tx: Transaction = {
      id: uid('tx'),
      type: txType,
      amount: numericAmount,
      currency,
      fxRateToBase: fxToBase,
      baseAmount: baseConverted,
      merchant:
        merchant.trim() ||
        (txType === 'lend' || txType === 'borrow'
          ? contacts.find((c) => c.id === contactId)?.name ?? 'Contact'
          : txType === 'transfer'
            ? 'Account Transfer'
            : 'Quick Entry'),
      category: txType === 'income' ? 'Income' : txType === 'transfer' || txType === 'lend' || txType === 'borrow' ? 'Transfers' : category,
      subcategory:
        txType === 'transfer'
          ? 'Internal'
          : txType === 'lend' || txType === 'borrow'
            ? 'Lending'
            : subcategory,
      tags: tagsText
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      accountId,
      toAccountId: txType === 'transfer' ? toAccountId : undefined,
      contactId: txType === 'lend' || txType === 'borrow' ? contactId : undefined,
      splits,
      note: note.trim(),
      timestamp: nowIso,
      isTaxDeductible,
      isReimbursable,
    };

    await recordTransaction(tx);

    // If user manually overrode category for a named merchant, train local rule engine
    if (categoryOverridden && learnOverrideRule && merchant.trim().length >= 2 && txType === 'expense') {
      const pat = merchant.trim().toLowerCase();
      const existing = await db.rules.filter((r) => r.pattern.toLowerCase() === pat).first();
      if (existing) {
        await db.rules.update(existing.id, {
          category,
          subcategory,
          learnedCount: existing.learnedCount + 1,
        });
      } else {
        await db.rules.put({
          id: uid('rule'),
          pattern: pat,
          matchType: 'contains',
          category,
          subcategory,
          priority: 85,
          learnedCount: 1,
        });
      }
    }

    onClose();
  };

  const subs = CATEGORY_TREE[category]?.subcategories ?? ['General'];

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSave}>
        <div
          style={{
            width: 42,
            height: 4,
            borderRadius: 99,
            background: 'rgba(255,255,255,0.2)',
            margin: '0 auto 14px',
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 className="font-display" style={{ margin: 0, fontSize: 19 }}>
            Frictionless Entry
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close entry modal"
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

        {/* Mode pills */}
        <div className="no-scrollbar" style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 14 }}>
          {(
            [
              ['expense', 'Expense'],
              ['income', 'Income'],
              ['transfer', 'Transfer'],
              ['lend', 'Lend'],
              ['borrow', 'Borrow'],
              ['recurring', 'Recurring'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setCategoryOverridden(false);
              }}
              style={{
                minHeight: 40,
                padding: '0 14px',
                borderRadius: 99,
                border: '1px solid rgba(255,255,255,0.08)',
                background: mode === id ? '#2e6bff' : '#181a24',
                color: mode === id ? '#fff' : '#94a3b8',
                fontSize: 12,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Amount + Currency */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 104px', gap: 8, marginBottom: 10 }}>
          <input
            className="input-field"
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="0.00"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            style={{ fontSize: 22, fontWeight: 700 }}
          />
          <select
            className="input-field"
            aria-label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {rates.map((r) => (
              <option key={r.currency} value={r.currency}>
                {r.currency} ({r.symbol})
              </option>
            ))}
          </select>
        </div>

        {currency !== baseCurrency && numericAmount > 0 && (
          <div style={{ fontSize: 11, color: '#93c5fd', marginBottom: 10 }}>
            Offline FX cached rate: ≈ {formatMoney(baseConverted, baseCurrency, rates)}
          </div>
        )}

        {/* Merchant / Title */}
        <input
          className="input-field"
          placeholder={
            mode === 'income'
              ? 'Source (e.g., Salary, Freelance Client)'
              : mode === 'lend' || mode === 'borrow'
                ? 'Reason / Item'
                : 'Merchant (e.g., Starbucks, Whole Foods, Uber)'
          }
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          style={{ marginBottom: 10 }}
        />

        {/* Account Selection */}
        <div style={{ display: 'grid', gridTemplateColumns: mode === 'transfer' ? '1fr 1fr' : '1fr', gap: 8, marginBottom: 10 }}>
          <select
            className="input-field"
            aria-label="Source account"
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
              const acc = accounts.find((a) => a.id === e.target.value);
              if (acc) setCurrency(acc.currency);
            }}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
          {mode === 'transfer' && (
            <select
              className="input-field"
              aria-label="Destination account"
              value={toAccountId}
              onChange={(e) => setToAccountId(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  To: {a.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Contact selection for Lend / Borrow */}
        {(mode === 'lend' || mode === 'borrow') && (
          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginBottom: 4 }}>
              {mode === 'lend' ? 'Borrower' : 'Lender'}
            </label>
            <select
              className="input-field"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.role})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Smart Auto-Categorization + Easy Override */}
        {(mode === 'expense' || mode === 'recurring' || mode === 'income') && (
          <div
            style={{
              background: '#191c26',
              borderRadius: 16,
              padding: 12,
              marginBottom: 10,
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, color: '#93c5fd', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} />
                {categoryOverridden
                  ? 'Manual Override'
                  : `Smart Tag (${prediction.source} · ${Math.round(prediction.confidence * 100)}%)`}
              </span>
              {categoryOverridden && (
                <label style={{ fontSize: 11, color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <input
                    type="checkbox"
                    checked={learnOverrideRule}
                    onChange={(e) => setLearnOverrideRule(e.target.checked)}
                  />
                  Learn rule
                </label>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select
                className="input-field"
                value={category}
                onChange={(e) => {
                  const c = e.target.value;
                  setCategory(c);
                  setSubcategory(CATEGORY_TREE[c]?.subcategories[0] ?? 'General');
                  setCategoryOverridden(true);
                }}
              >
                {Object.keys(CATEGORY_TREE).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                className="input-field"
                value={subcategory}
                onChange={(e) => {
                  setSubcategory(e.target.value);
                  setCategoryOverridden(true);
                }}
              >
                {subs.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Recurring options */}
        {mode === 'recurring' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <select
              className="input-field"
              value={cadence}
              onChange={(e) => setCadence(e.target.value as 'weekly' | 'monthly' | 'yearly')}
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              className="input-field"
              type="number"
              min={1}
              max={28}
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(Number(e.target.value))}
              placeholder="Billing Day (1-28)"
            />
          </div>
        )}

        {/* Split Expense Toggle */}
        {mode === 'expense' && contacts.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <button
              type="button"
              onClick={() => setEnableSplit((v) => !v)}
              className="btn-secondary"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                fontSize: 13,
              }}
            >
              <Users size={16} />
              {enableSplit ? 'Splitting Expense (Equal Shares)' : 'Split Expense with Borrowers'}
            </button>
            {enableSplit && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {contacts.map((c) => {
                  const active = splitContactIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSplitContactIds((prev) =>
                          active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      style={{
                        padding: '7px 12px',
                        borderRadius: 99,
                        border: '1px solid rgba(255,255,255,0.1)',
                        background: active ? '#2e6bff' : '#181a24',
                        color: active ? '#fff' : '#cbd5e1',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <input
          className="input-field"
          placeholder="Tags (comma separated, e.g. friday-night, client)"
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          style={{ marginBottom: 10 }}
        />
        <input
          className="input-field"
          placeholder="Optional note or receipt ref"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{ marginBottom: 12 }}
        />

        {/* Audit Tax & Reimbursable toggles */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
          <button
            type="button"
            onClick={() => setIsTaxDeductible((v) => !v)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.1)',
              background: isTaxDeductible ? 'rgba(34,197,94,0.18)' : '#181a24',
              color: isTaxDeductible ? '#86efac' : '#94a3b8',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <Receipt size={14} /> Tax Deductible
          </button>
          <button
            type="button"
            onClick={() => setIsReimbursable((v) => !v)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.1)',
              background: isReimbursable ? 'rgba(46,107,255,0.2)' : '#181a24',
              color: isReimbursable ? '#93c5fd' : '#94a3b8',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <Repeat size={14} /> Reimbursable
          </button>
        </div>

        <button type="submit" className="btn-primary" style={{ width: '100%', fontSize: 15 }}>
          Save Locally to Vault
        </button>
      </form>
    </div>
  );
};
