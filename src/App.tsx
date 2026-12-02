import { useEffect, useState } from 'react';
import { BarChart3, CreditCard, Home, Plus, ShieldCheck } from 'lucide-react';
import { db } from './db/database';
import { ensureSeeded } from './db/seed';
import { useLiveQuery } from './hooks/useDexieQuery';
import { useAndroidBack } from './hooks/useAndroidBack';
import type { AppSettings, Transaction } from './types';
import { WelcomeScreen, PinLockOverlay } from './components/WelcomeAndPinLock';
import { HomeDashboard } from './components/HomeDashboard';
import { AnalyticsView } from './components/AnalyticsView';
import { WalletAndContactsView } from './components/WalletAndContactsView';
import { VaultAndPlanView } from './components/VaultAndPlanView';
import { QuickAddSheet } from './components/QuickAddSheet';
import { TransactionInspectSheet } from './components/TransactionInspectSheet';

type TabKey = 'home' | 'analytics' | 'wallet' | 'vault';

const DEFAULT_SETTINGS: AppSettings = {
  id: 'main',
  profileName: 'ROBERT',
  baseCurrency: 'USD',
  pinHash: null,
  privacyBlur: false,
  onboarded: false,
  autoLockOnHide: true,
};

export function App() {
  const [seeded, setSeeded] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [unlocked, setUnlocked] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<
    'expense' | 'income' | 'transfer' | 'lend' | 'borrow' | 'recurring' | null
  >(null);

  const [inspectState, setInspectState] = useState<{
    title: string;
    subtitle: string;
    txs: Transaction[];
    enableOutlierToggle?: boolean;
  } | null>(null);

  useEffect(() => {
    void ensureSeeded().then(() => setSeeded(true));
  }, []);

  const settings = useLiveQuery(() => db.settings.get('main').then((s) => s ?? DEFAULT_SETTINGS), [], DEFAULT_SETTINGS);
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], []);
  const rules = useLiveQuery(() => db.rules.toArray(), [], []);
  const budgets = useLiveQuery(() => db.budgets.toArray(), [], []);
  const goals = useLiveQuery(() => db.goals.toArray(), [], []);
  const recurringBills = useLiveQuery(() => db.recurringBills.toArray(), [], []);
  const contacts = useLiveQuery(() => db.contacts.toArray(), [], []);
  const debts = useLiveQuery(() => db.debts.toArray(), [], []);
  const rates = useLiveQuery(() => db.fxRates.toArray(), [], []);

  // Auto-lock on launch (if PIN is configured) and whenever app moves to background
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && settings.pinHash && settings.autoLockOnHide) {
        setUnlocked(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [settings.pinHash, settings.autoLockOnHide]);

  // Android Back Button returns non-home tab to Home
  useAndroidBack(activeTab !== 'home', () => setActiveTab('home'), 'tab-nav');

  if (!seeded) {
    return (
      <div className="app-shell" style={{ display: 'grid', placeItems: 'center' }}>
        <p style={{ color: '#94a3b8', fontSize: 13 }}>Loading offline vault…</p>
      </div>
    );
  }

  if (!settings.onboarded) {
    return (
      <WelcomeScreen
        onComplete={async (profileName, pinHash) => {
          await db.settings.update('main', {
            profileName,
            pinHash,
            onboarded: true,
          });
          setUnlocked(true);
        }}
      />
    );
  }

  const mustShowPinLock = Boolean(settings.pinHash) && !unlocked;

  return (
    <div className="app-shell">
      {mustShowPinLock && settings.pinHash && (
        <PinLockOverlay
          expectedPinHash={settings.pinHash}
          profileName={settings.profileName}
          onUnlock={() => setUnlocked(true)}
        />
      )}

      {activeTab === 'home' && (
        <HomeDashboard
          settings={settings}
          accounts={accounts}
          transactions={transactions}
          rates={rates}
          onTogglePrivacyBlur={() => void db.settings.update('main', { privacyBlur: !settings.privacyBlur })}
          onOpenSettings={() => setActiveTab('vault')}
          onOpenWallet={() => setActiveTab('wallet')}
          onQuickAction={(action) => {
            if (action === 'transfer') setQuickAddMode('transfer');
            else if (action === 'taxes') {
              const taxTxs = transactions.filter((t) => t.isTaxDeductible || t.isReimbursable);
              setInspectState({
                title: 'Tax & Reimbursable Entries',
                subtitle: 'Audit-ready flagged transactions',
                txs: taxTxs,
              });
            } else if (action === 'transport') {
              const trTxs = transactions.filter((t) => t.category === 'Transport');
              setInspectState({
                title: 'Transport Spend',
                subtitle: `${trTxs.length} entries`,
                txs: trTxs,
              });
            } else {
              setQuickAddMode('recurring');
            }
          }}
          onInspectTransactions={(title, subtitle, txs) =>
            setInspectState({ title, subtitle, txs })
          }
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsView
          transactions={transactions}
          accounts={accounts}
          budgets={budgets}
          recurringBills={recurringBills}
          debts={debts}
          rates={rates}
          baseCurrency={settings.baseCurrency}
          privacyBlur={settings.privacyBlur}
          onInspectTransactions={(title, subtitle, txs, enableOutlierToggle) =>
            setInspectState({ title, subtitle, txs, enableOutlierToggle })
          }
        />
      )}

      {activeTab === 'wallet' && (
        <WalletAndContactsView
          accounts={accounts}
          contacts={contacts}
          transactions={transactions}
          rates={rates}
          baseCurrency={settings.baseCurrency}
          privacyBlur={settings.privacyBlur}
          onInspectTransactions={(title, subtitle, txs) =>
            setInspectState({ title, subtitle, txs })
          }
        />
      )}

      {activeTab === 'vault' && (
        <VaultAndPlanView
          settings={settings}
          budgets={budgets}
          goals={goals}
          rules={rules}
          rates={rates}
          transactions={transactions}
          onLockNow={() => setUnlocked(false)}
        />
      )}

      {/* 4-Tab Bottom Navigation Bar + Floating Center '+' Quick-Add Button */}
      <nav className="bottom-nav-dock" aria-label="Primary navigation">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 68px 1fr 1fr',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="tap-target"
            aria-label="Home"
            style={{
              background: 'transparent',
              border: 'none',
              color: activeTab === 'home' ? '#2e6bff' : '#64748b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              fontSize: 10,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Home size={20} />
            Home
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className="tap-target"
            aria-label="Analytics"
            style={{
              background: 'transparent',
              border: 'none',
              color: activeTab === 'analytics' ? '#2e6bff' : '#64748b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              fontSize: 10,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <BarChart3 size={20} />
            Graphs
          </button>

          {/* Elevated Floating '+' Quick-Add Button */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button
              type="button"
              aria-label="Quick add transaction"
              onClick={() => setQuickAddMode('expense')}
              style={{
                width: 58,
                height: 58,
                marginTop: -26,
                borderRadius: '50%',
                background: '#2e6bff',
                border: '4px solid #0b0c10',
                color: '#ffffff',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                boxShadow: '0 10px 26px rgba(46, 107, 255, 0.5)',
              }}
            >
              <Plus size={26} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className="tap-target"
            aria-label="Wallet and People"
            style={{
              background: 'transparent',
              border: 'none',
              color: activeTab === 'wallet' ? '#2e6bff' : '#64748b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              fontSize: 10,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <CreditCard size={20} />
            Wallet
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vault')}
            className="tap-target"
            aria-label="Plan and Vault"
            style={{
              background: 'transparent',
              border: 'none',
              color: activeTab === 'vault' ? '#2e6bff' : '#64748b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              fontSize: 10,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <ShieldCheck size={20} />
            Vault
          </button>
        </div>
      </nav>

      {quickAddMode && (
        <QuickAddSheet
          initialMode={quickAddMode}
          accounts={accounts}
          contacts={contacts}
          rules={rules}
          transactions={transactions}
          rates={rates}
          baseCurrency={settings.baseCurrency}
          onClose={() => setQuickAddMode(null)}
        />
      )}

      {inspectState && (
        <TransactionInspectSheet
          title={inspectState.title}
          subtitle={inspectState.subtitle}
          transactions={inspectState.txs}
          accounts={accounts}
          rates={rates}
          baseCurrency={settings.baseCurrency}
          privacyBlur={settings.privacyBlur}
          onClose={() => setInspectState(null)}
          onToggleOutlierExclude={
            inspectState.enableOutlierToggle
              ? async (tx) => {
                  const next = !tx.excludeFromOutliers;
                  await db.transactions.update(tx.id, { excludeFromOutliers: next });
                  setInspectState((prev) =>
                    prev
                      ? {
                          ...prev,
                          txs: prev.txs.map((t) =>
                            t.id === tx.id ? { ...t, excludeFromOutliers: next } : t
                          ),
                        }
                      : null
                  );
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

export default App;
