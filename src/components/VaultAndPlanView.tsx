import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Sparkles,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppSettings, Budget, CategoryRule, FxRate, SavingsGoal, Transaction } from '../types';
import { CATEGORY_TREE } from '../types';
import { db, uid } from '../db/database';
import { formatMoney } from '../utils/currency';
import { hashPinSha256 } from '../utils/crypto';
import {
  exportAuditHtmlReport,
  exportCsvLedger,
  exportEncryptedBackup,
  restoreFromBackupFile,
} from '../utils/backup';

interface VaultAndPlanViewProps {
  settings: AppSettings;
  budgets: Budget[];
  goals: SavingsGoal[];
  rules: CategoryRule[];
  rates: FxRate[];
  transactions: Transaction[];
  onLockNow: () => void;
}

export const VaultAndPlanView: React.FC<VaultAndPlanViewProps> = ({
  settings,
  budgets,
  goals,
  rules,
  rates,
  transactions,
  onLockNow,
}) => {
  const [section, setSection] = useState<'budgets' | 'rules' | 'fx' | 'backup'>('budgets');
  const [newRulePat, setNewRulePat] = useState('');
  const [newRuleCat, setNewRuleCat] = useState('Food');
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3600);
  };

  const handleSavePin = async () => {
    if (pinInput.length !== 4) {
      notify('Enter exactly 4 digits to set PIN.');
      return;
    }
    const hash = await hashPinSha256(pinInput);
    await db.settings.update('main', { pinHash: hash });
    setPinInput('');
    notify('4-digit SHA-256 PIN saved locally.');
  };

  const handleClearPin = async () => {
    await db.settings.update('main', { pinHash: null });
    notify('PIN lock disabled.');
  };

  const handleEncryptedExport = async () => {
    const pwd = passphrase.trim() || window.prompt('Enter passphrase to AES-256 encrypt backup:');
    if (!pwd) return;
    await exportEncryptedBackup(pwd);
    setPassphrase('');
    notify('Encrypted .tlbackup.json exported.');
  };

  const handleRestoreUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const res = await restoreFromBackupFile(text, passphrase.trim() || undefined);
      notify(`Restored ${res.transactions} transactions and ${res.accounts} accounts.`);
    } catch (err) {
      if (err instanceof Error && err.message === 'PASSPHRASE_REQUIRED') {
        const pwd = window.prompt('This backup is AES-256 encrypted. Enter passphrase:');
        if (!pwd) return;
        try {
          const res = await restoreFromBackupFile(text, pwd);
          notify(`Decrypted & restored ${res.transactions} transactions.`);
        } catch {
          notify('Incorrect passphrase or corrupted backup file.');
        }
      } else {
        notify('Invalid backup file.');
      }
    }
    e.target.value = '';
  };

  const recent30Expenses = transactions.filter(
    (t) => t.type === 'expense' && (Date.now() - new Date(t.timestamp).getTime()) / 86400000 <= 30
  );

  return (
    <div style={{ padding: '4px 16px 24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <h2 className="font-display" style={{ margin: 0, fontSize: 22 }}>
            Plan & Privacy Vault
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: '#94a3b8' }}>
            Zero telemetry · IndexedDB · Offline APK ready
          </p>
        </div>
        {settings.pinHash && (
          <button
            type="button"
            onClick={onLockNow}
            className="btn-secondary"
            style={{ padding: '0 12px', minHeight: 42, fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Lock size={14} /> Lock
          </button>
        )}
      </div>

      {statusMsg && (
        <div
          style={{
            background: 'rgba(46,107,255,0.2)',
            border: '1px solid #2e6bff',
            borderRadius: 14,
            padding: '10px 14px',
            marginBottom: 12,
            fontSize: 12,
            color: '#dbeafe',
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Sub-navigation pills */}
      <div className="no-scrollbar" style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 16 }}>
        {(
          [
            ['budgets', 'Budgets & Goals'],
            ['rules', 'Smart Rules'],
            ['fx', 'Offline FX'],
            ['backup', 'Backup & Security'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            style={{
              minHeight: 42,
              padding: '0 14px',
              borderRadius: 99,
              border: '1px solid rgba(255,255,255,0.08)',
              background: section === id ? '#2e6bff' : '#151822',
              color: section === id ? '#fff' : '#94a3b8',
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

      {section === 'budgets' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-surface" style={{ padding: 16 }}>
            <h3 className="font-display" style={{ margin: '0 0 10px', fontSize: 16 }}>
              Category Monthly Budgets
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {budgets.map((b) => {
                const spent = recent30Expenses
                  .filter((t) => t.category === b.category)
                  .reduce((s, t) => s + t.baseAmount, 0);
                const pct = Math.min(100, (spent / Math.max(1, b.monthlyLimit)) * 100);
                return (
                  <div key={b.id} style={{ background: '#181a24', borderRadius: 14, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}>{b.category}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={settings.privacyBlur ? 'privacy-blur-text' : ''} style={{ fontSize: 12, color: '#94a3b8' }}>
                          {formatMoney(spent, settings.baseCurrency, rates, settings.privacyBlur, true)} /
                        </span>
                        <input
                          type="number"
                          aria-label={`${b.category} monthly budget`}
                          value={b.monthlyLimit}
                          onChange={(e) =>
                            void db.budgets.update(b.id, { monthlyLimit: Math.max(10, Number(e.target.value)) })
                          }
                          style={{
                            width: 78,
                            background: '#0e1017',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: 8,
                            color: '#fff',
                            padding: '4px 6px',
                            fontSize: 12,
                          }}
                        />
                      </div>
                    </div>
                    <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.08)' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${pct}%`,
                          borderRadius: 99,
                          background: pct >= 95 ? '#ef4444' : pct >= b.alertThresholdPct ? '#f59e0b' : '#22c55e',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card-surface" style={{ padding: 16 }}>
            <h3 className="font-display" style={{ margin: '0 0 10px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Target size={18} color="#2e6bff" /> Savings Goals
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
              {goals.map((g) => {
                const pct = Math.min(100, (g.currentAmount / Math.max(1, g.targetAmount)) * 100);
                return (
                  <div key={g.id} style={{ background: '#181a24', borderRadius: 14, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                      <strong>{g.name}</strong>
                      <span className={settings.privacyBlur ? 'privacy-blur-text' : ''}>
                        {formatMoney(g.currentAmount, settings.baseCurrency, rates, settings.privacyBlur, true)} /{' '}
                        {formatMoney(g.targetAmount, settings.baseCurrency, rates, settings.privacyBlur, true)}
                      </span>
                    </div>
                    <div style={{ height: 7, borderRadius: 99, background: 'rgba(255,255,255,0.08)', marginBottom: 8 }}>
                      <div style={{ height: '100%', width: `${pct}%`, borderRadius: 99, background: g.color }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#94a3b8' }}>
                      <span>Target: {g.deadline}</span>
                      <button
                        type="button"
                        onClick={() => void db.goals.update(g.id, { currentAmount: g.currentAmount + 100 })}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 8,
                          border: '1px solid rgba(255,255,255,0.1)',
                          background: '#2e6bff',
                          color: '#fff',
                          fontSize: 11,
                          cursor: 'pointer',
                        }}
                      >
                        +100 Boost
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px 48px', gap: 8 }}>
              <input
                className="input-field"
                placeholder="New Goal Name"
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
              />
              <input
                className="input-field"
                type="number"
                placeholder="Target"
                value={newGoalTarget}
                onChange={(e) => setNewGoalTarget(e.target.value)}
              />
              <button
                type="button"
                className="btn-primary"
                aria-label="Add savings goal"
                onClick={async () => {
                  if (!newGoalName.trim() || !(parseFloat(newGoalTarget) > 0)) return;
                  await db.goals.put({
                    id: uid('goal'),
                    name: newGoalName.trim(),
                    targetAmount: parseFloat(newGoalTarget),
                    currentAmount: 0,
                    deadline: '2027-12-31',
                    color: '#2e6bff',
                  });
                  setNewGoalName('');
                  setNewGoalTarget('');
                }}
              >
                <Plus size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {section === 'rules' && (
        <div className="card-surface" style={{ padding: 16 }}>
          <h3 className="font-display" style={{ margin: '0 0 6px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} color="#2e6bff" /> Local Smart Categorization Rules
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#94a3b8' }}>
            Runs 100% on-device. Every manual override strengthens your local merchant classifier.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px 48px', gap: 8, marginBottom: 14 }}>
            <input
              className="input-field"
              placeholder="Merchant keyword (e.g. zomato)"
              value={newRulePat}
              onChange={(e) => setNewRulePat(e.target.value)}
            />
            <select
              className="input-field"
              value={newRuleCat}
              onChange={(e) => setNewRuleCat(e.target.value)}
            >
              {Object.keys(CATEGORY_TREE).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-primary"
              aria-label="Add local rule"
              onClick={async () => {
                if (!newRulePat.trim()) return;
                await db.rules.put({
                  id: uid('rule'),
                  pattern: newRulePat.trim().toLowerCase(),
                  matchType: 'contains',
                  category: newRuleCat,
                  subcategory: CATEGORY_TREE[newRuleCat]?.subcategories[0] ?? 'General',
                  priority: 90,
                  learnedCount: 1,
                });
                setNewRulePat('');
              }}
            >
              <Plus size={18} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rules.map((r) => (
              <div
                key={r.id}
                style={{
                  background: '#181a24',
                  borderRadius: 12,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                }}
              >
                <div>
                  <strong>"{r.pattern}"</strong> → <span style={{ color: '#93c5fd' }}>{r.category} / {r.subcategory}</span>
                  <div style={{ fontSize: 10, color: '#64748b' }}>Learned score: {r.learnedCount}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void db.rules.delete(r.id)}
                  aria-label="Delete rule"
                  style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: 8 }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'fx' && (
        <div className="card-surface" style={{ padding: 16 }}>
          <h3 className="font-display" style={{ margin: '0 0 6px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <RefreshCw size={18} color="#2e6bff" /> Cached Offline Exchange Rates
          </h3>
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#94a3b8' }}>
            Zero network calls. Edit offline rates per 1 USD below or switch base currency.
          </p>

          <label style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginBottom: 4 }}>
            Base Reporting Currency
          </label>
          <select
            className="input-field"
            value={settings.baseCurrency}
            onChange={(e) => void db.settings.update('main', { baseCurrency: e.target.value })}
            style={{ marginBottom: 14 }}
          >
            {rates.map((r) => (
              <option key={r.currency} value={r.currency}>
                {r.currency} — {r.name} ({r.symbol})
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rates.map((r) => (
              <div
                key={r.currency}
                style={{
                  background: '#181a24',
                  borderRadius: 12,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <strong style={{ fontSize: 13 }}>
                    {r.currency} ({r.symbol})
                  </strong>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{r.name}</div>
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={r.ratePerUSD}
                  disabled={r.currency === 'USD'}
                  aria-label={`Rate for ${r.currency}`}
                  onChange={(e) =>
                    void db.fxRates.update(r.currency, {
                      ratePerUSD: Math.max(0.0001, parseFloat(e.target.value) || 1),
                      updatedAt: new Date().toISOString().slice(0, 10),
                    })
                  }
                  style={{
                    width: 96,
                    background: '#0e1017',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    color: '#fff',
                    padding: '6px 8px',
                    textAlign: 'right',
                    fontSize: 13,
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'backup' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Audit-Ready Exports & Bulletproof Backup / Restore */}
          <div className="card-surface" style={{ padding: 16 }}>
            <h3 className="font-display" style={{ margin: '0 0 6px', fontSize: 16 }}>
              Audit Reports & Encrypted Backups
            </h3>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#94a3b8' }}>
              Survive APK reinstalls with AES-256-GCM encrypted JSON, CSV, and Tax/Reimbursement statements.
            </p>

            <input
              className="input-field"
              type="password"
              placeholder="Encryption passphrase (optional prompt if blank)"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              style={{ marginBottom: 10 }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void handleEncryptedExport()}
                style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <Download size={15} /> Encrypted JSON
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void exportCsvLedger(false).then(() => notify('CSV exported.'))}
                style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <FileSpreadsheet size={15} /> Export CSV
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void exportCsvLedger(true).then(() => notify('Audit Tax/Reimb CSV exported.'))}
                style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <FileText size={15} /> Tax Audit CSV
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  void exportAuditHtmlReport(settings.baseCurrency).then(() =>
                    notify('Audit HTML Statement downloaded.')
                  )
                }
                style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <FileText size={15} /> Tax Statement
              </button>
            </div>

            <label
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
              <Upload size={16} /> Import / Restore Backup (.json / .tlbackup.json)
              <input type="file" accept=".json,.tlbackup.json" onChange={handleRestoreUpload} style={{ display: 'none' }} />
            </label>
          </div>

          {/* Security & App Lock */}
          <div className="card-surface" style={{ padding: 16 }}>
            <h3 className="font-display" style={{ margin: '0 0 10px', fontSize: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={18} color="#2e6bff" /> PIN Lock & Privacy Controls
            </h3>

            <label style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginBottom: 4 }}>
              Profile Display Name
            </label>
            <input
              className="input-field"
              value={settings.profileName}
              onChange={(e) => void db.settings.update('main', { profileName: e.target.value })}
              style={{ marginBottom: 12 }}
            />

            <label style={{ fontSize: 11, color: '#94a3b8', display: 'block', marginBottom: 4 }}>
              {settings.pinHash ? 'Update 4-Digit PIN (SHA-256)' : 'Enable 4-Digit App PIN (SHA-256)'}
            </label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input
                className="input-field"
                type="password"
                inputMode="numeric"
                maxLength={4}
                placeholder="4-digit PIN"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              />
              <button type="button" className="btn-primary" style={{ padding: '0 16px' }} onClick={() => void handleSavePin()}>
                Save
              </button>
              {settings.pinHash && (
                <button type="button" className="btn-secondary" style={{ padding: '0 12px' }} onClick={() => void handleClearPin()}>
                  Off
                </button>
              )}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, fontSize: 13 }}>
              <span>Auto-lock when moved to background</span>
              <input
                type="checkbox"
                checked={settings.autoLockOnHide}
                onChange={(e) => void db.settings.update('main', { autoLockOnHide: e.target.checked })}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
