import React, { useMemo, useState } from 'react';
import {
  Banknote,
  CreditCard,
  Plus,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { Account, AccountType, Contact, FxRate, Transaction } from '../types';
import { db, recordTransaction, uid } from '../db/database';
import { formatMoney, getFxMultiplier } from '../utils/currency';
import { AccountLogo } from './AccountLogo';
import { useAndroidBack } from '../hooks/useAndroidBack';

interface WalletAndContactsViewProps {
  accounts: Account[];
  contacts: Contact[];
  transactions: Transaction[];
  rates: FxRate[];
  baseCurrency: string;
  privacyBlur: boolean;
  onInspectTransactions: (title: string, subtitle: string, txs: Transaction[]) => void;
}

/**
 * Downscales any uploaded bank logo image (e.g., SBI PNG/JPG/WebP) to a crisp 128x128 DataURL
 * so IndexedDB stays fast and compact on Android WebView.
 */
function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 128;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/png', 0.9));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const WalletAndContactsView: React.FC<WalletAndContactsViewProps> = ({
  accounts,
  contacts,
  transactions,
  rates,
  baseCurrency,
  privacyBlur,
  onInspectTransactions,
}) => {
  const [subTab, setSubTab] = useState<'accounts' | 'people'>('accounts');
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [showAddContact, setShowAddContact] = useState(false);

  useAndroidBack(showAddAccount, () => setShowAddAccount(false), 'add-account-sheet');
  useAndroidBack(showAddContact, () => setShowAddContact(false), 'add-contact-sheet');

  // Add Account Form State
  const [accName, setAccName] = useState('');
  const [accInst, setAccInst] = useState('');
  const [accType, setAccType] = useState<AccountType>('bank');
  const [accCurrency, setAccCurrency] = useState(baseCurrency);
  const [accBalance, setAccBalance] = useState('');
  const [accLimit, setAccLimit] = useState('10000');
  const [accLast4, setAccLast4] = useState('1234');
  const [accExpiry, setAccExpiry] = useState('12/29');
  const [accNetwork, setAccNetwork] = useState<Account['network']>('VISA');
  const [accLogoPreset, setAccLogoPreset] = useState<Account['logoPreset']>('sbi');
  const [accLogoDataUrl, setAccLogoDataUrl] = useState<string | undefined>(undefined);

  // Add Contact Form State
  const [conName, setConName] = useState('');
  const [conRole, setConRole] = useState<Contact['role']>('borrower');
  const [conNote, setConNote] = useState('');

  // Quick Settle State
  const [settleContact, setSettleContact] = useState<Contact | null>(null);
  const [settleAmt, setSettleAmt] = useState('');
  const [settleAccountId, setSettleAccountId] = useState(accounts[0]?.id ?? '');
  useAndroidBack(settleContact !== null, () => setSettleContact(null), 'settle-contact-sheet');

  // Compute per-contact net balance (positive = they owe you / borrower, negative = you owe them / lender)
  const contactBalances = useMemo(() => {
    const map = new Map<string, { net: number; txs: Transaction[] }>();
    for (const c of contacts) map.set(c.id, { net: 0, txs: [] });

    for (const tx of transactions) {
      if (tx.contactId && map.has(tx.contactId)) {
        const entry = map.get(tx.contactId)!;
        entry.txs.push(tx);
        if (tx.type === 'lend') entry.net += tx.baseAmount;
        else if (tx.type === 'collect_borrower') entry.net -= tx.baseAmount;
        else if (tx.type === 'borrow') entry.net -= tx.baseAmount;
        else if (tx.type === 'repay_lender') entry.net += tx.baseAmount;
      }
      if (tx.splits) {
        for (const sp of tx.splits) {
          if (map.has(sp.contactId)) {
            const entry = map.get(sp.contactId)!;
            entry.txs.push(tx);
            if (!sp.settled) entry.net += sp.amount * tx.fxRateToBase;
          }
        }
      }
    }
    return map;
  }, [contacts, transactions]);

  const totalOwedToMe = Array.from(contactBalances.values())
    .filter((v) => v.net > 0)
    .reduce((s, v) => s + v.net, 0);
  const totalIOwe = Array.from(contactBalances.values())
    .filter((v) => v.net < 0)
    .reduce((s, v) => s + Math.abs(v.net), 0);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImageToDataUrl(file);
    setAccLogoDataUrl(dataUrl);
    setAccLogoPreset('custom');
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    await db.accounts.put({
      id: uid('acc'),
      name: accName.trim(),
      institution: accInst.trim() || (accType === 'cash' ? 'Physical Cash' : accName.trim()),
      type: accType,
      currency: accCurrency,
      balance: parseFloat(accBalance) || 0,
      creditLimit: accType === 'credit_card' ? parseFloat(accLimit) || 5000 : undefined,
      last4: accType === 'cash' ? undefined : accLast4.slice(-4),
      expiry: accType === 'credit_card' ? accExpiry : undefined,
      network: accType === 'cash' ? 'Cash' : accType === 'bank' ? 'Bank' : accNetwork,
      logoPreset: accType === 'cash' ? 'cash' : accLogoPreset,
      logoDataUrl: accLogoDataUrl,
      accentColor: accType === 'cash' ? '#10b981' : '#2e6bff',
      createdAt: new Date().toISOString(),
    });
    setAccName('');
    setAccInst('');
    setAccBalance('');
    setAccLogoDataUrl(undefined);
    setShowAddAccount(false);
  };

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conName.trim()) return;
    const colors = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];
    await db.contacts.put({
      id: uid('con'),
      name: conName.trim(),
      role: conRole,
      note: conNote.trim(),
      color: colors[contacts.length % colors.length],
      createdAt: new Date().toISOString(),
    });
    setConName('');
    setConNote('');
    setShowAddContact(false);
  };

  const handleSettle = async (kind: 'collect_borrower' | 'repay_lender') => {
    if (!settleContact) return;
    const amt = parseFloat(settleAmt) || 0;
    if (amt <= 0) return;
    const acc = accounts.find((a) => a.id === settleAccountId) ?? accounts[0];
    if (!acc) return;
    const fx = getFxMultiplier(acc.currency, baseCurrency, rates);
    await recordTransaction({
      id: uid('tx'),
      type: kind,
      amount: amt,
      currency: acc.currency,
      fxRateToBase: fx,
      baseAmount: Math.round(amt * fx * 100) / 100,
      merchant: settleContact.name,
      category: 'Transfers',
      subcategory: 'Repayment',
      tags: ['settlement'],
      accountId: acc.id,
      contactId: settleContact.id,
      note: kind === 'collect_borrower' ? 'Borrower repayment received' : 'Lender debt repaid',
      timestamp: new Date().toISOString(),
      isTaxDeductible: false,
      isReimbursable: false,
    });
    setSettleAmt('');
    setSettleContact(null);
  };

  const creditCards = accounts.filter((a) => a.type === 'credit_card');
  const bankAndCash = accounts.filter((a) => a.type !== 'credit_card');

  return (
    <div style={{ padding: '4px 16px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 className="font-display" style={{ margin: 0, fontSize: 22 }}>
          Wallet & People
        </h2>
        <button
          type="button"
          onClick={() => (subTab === 'accounts' ? setShowAddAccount(true) : setShowAddContact(true))}
          className="btn-primary"
          style={{ padding: '0 14px', minHeight: 42, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          {subTab === 'accounts' ? <Plus size={16} /> : <UserPlus size={16} />}
          {subTab === 'accounts' ? 'Add Account' : 'Add Person'}
        </button>
      </div>

      {/* Sub-tab toggle */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => setSubTab('accounts')}
          style={{
            minHeight: 48,
            borderRadius: 16,
            border: '1px solid rgba(255,255,255,0.08)',
            background: subTab === 'accounts' ? '#2e6bff' : '#151822',
            color: subTab === 'accounts' ? '#fff' : '#94a3b8',
            fontWeight: 600,
            fontSize: 13,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            cursor: 'pointer',
          }}
        >
          <CreditCard size={16} /> Cards, Banks & Cash
        </button>
        <button
          type="button"
          onClick={() => setSubTab('people')}
          style={{
            minHeight: 48,
            borderRadius: 16,
            border: '1px solid rgba(255,255,255,0.08)',
            background: subTab === 'people' ? '#2e6bff' : '#151822',
            color: subTab === 'people' ? '#fff' : '#94a3b8',
            fontWeight: 600,
            fontSize: 13,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            cursor: 'pointer',
          }}
        >
          <Users size={16} /> Lenders & Borrowers
        </button>
      </div>

      {subTab === 'accounts' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Credit Cards Card-like Interface */}
          <div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, fontWeight: 600 }}>
              CREDIT CARDS ({creditCards.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {creditCards.map((card) => {
                const utilPct = card.creditLimit ? Math.min(100, (card.balance / card.creditLimit) * 100) : 0;
                return (
                  <div key={card.id} className="credit-card-visual" style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <AccountLogo account={card} size={38} />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{card.name}</div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>
                            {card.institution} · **** {card.last4 ?? '0000'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${card.name}`}
                        onClick={() => {
                          if (accounts.length > 1) void db.accounts.delete(card.id);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          padding: 8,
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                      <div>
                        <div style={{ fontSize: 11, color: '#94a3b8' }}>Card Balance</div>
                        <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 22, fontWeight: 800 }}>
                          {formatMoney(card.balance, card.currency, rates, privacyBlur)}
                        </div>
                      </div>
                      <span style={{ fontWeight: 800, fontStyle: 'italic', fontSize: 17 }}>{card.network}</span>
                    </div>

                    {card.creditLimit && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>
                          <span>Limit Utilization ({utilPct.toFixed(0)}%)</span>
                          <span className={privacyBlur ? 'privacy-blur-text' : ''}>
                            Cap: {formatMoney(card.creditLimit, card.currency, rates, privacyBlur, true)}
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.1)' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${utilPct}%`,
                              borderRadius: 99,
                              background: utilPct > 80 ? '#ef4444' : '#2e6bff',
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bank Accounts (with custom uploaded logos e.g. SBI) & Physical Cash */}
          <div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 8, fontWeight: 600 }}>
              BANK ACCOUNTS & CASH ({bankAndCash.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {bankAndCash.map((acc) => (
                <div
                  key={acc.id}
                  className="card-surface"
                  style={{
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <AccountLogo account={acc} size={46} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{acc.name}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                        {acc.type === 'cash' ? (
                          <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Banknote size={12} /> Cash Option
                          </span>
                        ) : (
                          `${acc.institution} · **** ${acc.last4 ?? '0000'}`
                        )}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontWeight: 700, fontSize: 16 }}>
                      {formatMoney(acc.balance, acc.currency, rates, privacyBlur)}
                    </div>
                    <div style={{ fontSize: 10, color: '#64748b' }}>{acc.currency}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="card-surface" style={{ padding: 14 }}>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>Borrowers Owe You</div>
              <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 18, fontWeight: 800, color: '#22c55e', marginTop: 4 }}>
                {formatMoney(totalOwedToMe, baseCurrency, rates, privacyBlur)}
              </div>
            </div>
            <div className="card-surface" style={{ padding: 14 }}>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>You Owe Lenders</div>
              <div className={privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 18, fontWeight: 800, color: '#f59e0b', marginTop: 4 }}>
                {formatMoney(totalIOwe, baseCurrency, rates, privacyBlur)}
              </div>
            </div>
          </div>

          {contacts.map((c) => {
            const info = contactBalances.get(c.id) ?? { net: 0, txs: [] };
            return (
              <div key={c.id} className="card-surface" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: `${c.color}28`,
                        border: `1px solid ${c.color}66`,
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                      }}
                    >
                      {c.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{c.name}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>
                        Role: <span style={{ textTransform: 'capitalize' }}>{c.role}</span> · {c.note || 'No note'}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      className={privacyBlur ? 'privacy-blur-text' : ''}
                      style={{
                        fontWeight: 800,
                        fontSize: 15,
                        color: info.net > 0 ? '#22c55e' : info.net < 0 ? '#f59e0b' : '#94a3b8',
                      }}
                    >
                      {info.net >= 0 ? '+' : '-'}
                      {formatMoney(Math.abs(info.net), baseCurrency, rates, privacyBlur)}
                    </div>
                    <div style={{ fontSize: 10, color: '#64748b' }}>
                      {info.net > 0 ? 'Owes you' : info.net < 0 ? 'You owe' : 'Settled'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ flex: 1, minHeight: 40, fontSize: 12 }}
                    onClick={() => onInspectTransactions(c.name, `${info.txs.length} shared entries`, info.txs)}
                  >
                    History ({info.txs.length})
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ flex: 1, minHeight: 40, fontSize: 12 }}
                    onClick={() => {
                      setSettleContact(c);
                      setSettleAmt(Math.abs(info.net) > 0 ? String(Math.round(Math.abs(info.net) * 100) / 100) : '');
                    }}
                  >
                    Record Repay / Collect
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Account Bottom Sheet (Supports SBI / Bank Image Upload, Credit Card, Cash) */}
      {showAddAccount && (
        <div className="sheet-backdrop" onClick={() => setShowAddAccount(false)}>
          <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateAccount}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="font-display" style={{ margin: 0, fontSize: 18 }}>
                Add Bank, Card or Cash
              </h3>
              <button
                type="button"
                onClick={() => setShowAddAccount(false)}
                className="tap-target"
                style={{ background: '#1b1e29', border: 'none', borderRadius: '50%', color: '#fff', display: 'grid', placeItems: 'center' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
              {(
                [
                  ['bank', 'Bank Account'],
                  ['credit_card', 'Credit Card'],
                  ['cash', 'Cash Wallet'],
                ] as const
              ).map(([t, label]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAccType(t)}
                  style={{
                    minHeight: 44,
                    borderRadius: 12,
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: accType === t ? '#2e6bff' : '#181a24',
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <input
              className="input-field"
              required
              placeholder={
                accType === 'bank'
                  ? 'Account Name (e.g. State Bank of India)'
                  : accType === 'credit_card'
                    ? 'Card Name (e.g. SBI SimplyCLICK)'
                    : 'Cash Wallet Name (e.g. Travel Cash)'
              }
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              style={{ marginBottom: 10 }}
            />

            {accType !== 'cash' && (
              <input
                className="input-field"
                placeholder="Institution (e.g. State Bank of India)"
                value={accInst}
                onChange={(e) => setAccInst(e.target.value)}
                style={{ marginBottom: 10 }}
              />
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8, marginBottom: 10 }}>
              <input
                className="input-field"
                type="number"
                step="0.01"
                placeholder="Opening Balance"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
              />
              <select
                className="input-field"
                value={accCurrency}
                onChange={(e) => setAccCurrency(e.target.value)}
              >
                {rates.map((r) => (
                  <option key={r.currency} value={r.currency}>
                    {r.currency}
                  </option>
                ))}
              </select>
            </div>

            {accType !== 'cash' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                <input
                  className="input-field"
                  maxLength={4}
                  placeholder="Last 4 digits"
                  value={accLast4}
                  onChange={(e) => setAccLast4(e.target.value)}
                />
                {accType === 'credit_card' ? (
                  <input
                    className="input-field"
                    placeholder="Expiry MM/YY"
                    value={accExpiry}
                    onChange={(e) => setAccExpiry(e.target.value)}
                  />
                ) : (
                  <select
                    className="input-field"
                    value={accLogoPreset}
                    onChange={(e) => setAccLogoPreset(e.target.value as Account['logoPreset'])}
                  >
                    <option value="sbi">SBI Preset Logo</option>
                    <option value="hdfc">HDFC Preset Logo</option>
                    <option value="icici">ICICI Preset Logo</option>
                    <option value="chase">Generic Bank</option>
                  </select>
                )}
              </div>
            )}

            {accType === 'credit_card' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                <input
                  className="input-field"
                  type="number"
                  placeholder="Credit Limit"
                  value={accLimit}
                  onChange={(e) => setAccLimit(e.target.value)}
                />
                <select
                  className="input-field"
                  value={accNetwork}
                  onChange={(e) => setAccNetwork(e.target.value as Account['network'])}
                >
                  <option value="VISA">VISA</option>
                  <option value="Mastercard">Mastercard</option>
                  <option value="RuPay">RuPay</option>
                  <option value="Amex">Amex</option>
                </select>
              </div>
            )}

            {/* Custom Account Image / Bank Logo Upload (e.g., State Bank of India logo) */}
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 14,
                background: '#191c26',
                border: '1px dashed rgba(255,255,255,0.2)',
                cursor: 'pointer',
                marginBottom: 16,
              }}
            >
              {accLogoDataUrl ? (
                <img src={accLogoDataUrl} alt="Uploaded bank logo" style={{ width: 42, height: 42, borderRadius: 12 }} />
              ) : (
                <Upload size={20} color="#93c5fd" />
              )}
              <div style={{ fontSize: 12 }}>
                <div style={{ fontWeight: 600 }}>Upload Bank Logo / Account Image</div>
                <div style={{ color: '#94a3b8' }}>e.g., State Bank of India PNG/JPG/SVG (stored locally)</div>
              </div>
              <input type="file" accept="image/*" onChange={handleUploadLogo} style={{ display: 'none' }} />
            </label>

            <button type="submit" className="btn-primary" style={{ width: '100%' }}>
              Save Account Locally
            </button>
          </form>
        </div>
      )}

      {/* Add Lender / Borrower Sheet */}
      {showAddContact && (
        <div className="sheet-backdrop" onClick={() => setShowAddContact(false)}>
          <form className="sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleCreateContact}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="font-display" style={{ margin: 0, fontSize: 18 }}>
                Add Lender or Borrower
              </h3>
              <button
                type="button"
                onClick={() => setShowAddContact(false)}
                className="tap-target"
                style={{ background: '#1b1e29', border: 'none', borderRadius: '50%', color: '#fff', display: 'grid', placeItems: 'center' }}
              >
                <X size={20} />
              </button>
            </div>

            <input
              className="input-field"
              required
              placeholder="Person / Institution Name"
              value={conName}
              onChange={(e) => setConName(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            <select
              className="input-field"
              value={conRole}
              onChange={(e) => setConRole(e.target.value as Contact['role'])}
              style={{ marginBottom: 10 }}
            >
              <option value="borrower">Borrower (Owes you money)</option>
              <option value="lender">Lender (You owe them money)</option>
              <option value="both">Both (Mutual splits & loans)</option>
            </select>
            <input
              className="input-field"
              placeholder="Note (e.g., Apartment split, Trip)"
              value={conNote}
              onChange={(e) => setConNote(e.target.value)}
              style={{ marginBottom: 16 }}
            />
            <button type="submit" className="btn-primary" style={{ width: '100%' }}>
              Save Contact
            </button>
          </form>
        </div>
      )}

      {/* Quick Settle Sheet */}
      {settleContact && (
        <div className="sheet-backdrop" onClick={() => setSettleContact(null)}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display" style={{ margin: '0 0 12px', fontSize: 18 }}>
              Settle with {settleContact.name}
            </h3>
            <input
              className="input-field"
              type="number"
              step="0.01"
              placeholder="Amount"
              value={settleAmt}
              onChange={(e) => setSettleAmt(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            <select
              className="input-field"
              value={settleAccountId}
              onChange={(e) => setSettleAccountId(e.target.value)}
              style={{ marginBottom: 14 }}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency})
                </option>
              ))}
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void handleSettle('collect_borrower')}
              >
                Collect From Borrower
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void handleSettle('repay_lender')}
              >
                Repay Lender
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
