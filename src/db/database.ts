import Dexie, { type Table } from 'dexie';
import type {
  Account,
  AppSettings,
  Budget,
  CategoryRule,
  Contact,
  DebtItem,
  FxRate,
  RecurringBill,
  SavingsGoal,
  Transaction,
} from '../types';

export class TraceLedgerDatabase extends Dexie {
  accounts!: Table<Account, string>;
  transactions!: Table<Transaction, string>;
  rules!: Table<CategoryRule, string>;
  budgets!: Table<Budget, string>;
  goals!: Table<SavingsGoal, string>;
  recurringBills!: Table<RecurringBill, string>;
  contacts!: Table<Contact, string>;
  debts!: Table<DebtItem, string>;
  fxRates!: Table<FxRate, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('TraceLedgerOfflineDB');
    this.version(1).stores({
      accounts: 'id, type, currency, name',
      transactions: 'id, type, timestamp, category, subcategory, merchant, accountId, contactId, recurringId',
      rules: 'id, pattern, category, priority',
      budgets: 'id, category',
      goals: 'id, name',
      recurringBills: 'id, nextDueDate, active, accountId',
      contacts: 'id, name, role',
      debts: 'id, name, apr',
      fxRates: 'currency',
      settings: 'id',
    });
  }
}

export const db = new TraceLedgerDatabase();

export function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Adds a transaction and updates involved account balances atomically in IndexedDB.
 */
export async function recordTransaction(tx: Transaction): Promise<void> {
  await db.transaction('rw', db.transactions, db.accounts, db.rules, async () => {
    await db.transactions.put(tx);

    const src = await db.accounts.get(tx.accountId);
    if (src) {
      let delta = 0;
      if (tx.type === 'expense' || tx.type === 'transfer' || tx.type === 'lend' || tx.type === 'repay_lender') {
        delta = src.type === 'credit_card' ? -tx.amount : -tx.amount;
      } else if (tx.type === 'income' || tx.type === 'borrow' || tx.type === 'collect_borrower') {
        delta = tx.amount;
      }
      await db.accounts.update(src.id, {
        balance: Math.round((src.balance + delta) * 100) / 100,
      });
    }

    if (tx.type === 'transfer' && tx.toAccountId) {
      const dst = await db.accounts.get(tx.toAccountId);
      if (dst) {
        const creditAmount = tx.currency === dst.currency ? tx.amount : tx.baseAmount;
        await db.accounts.update(dst.id, {
          balance: Math.round((dst.balance + creditAmount) * 100) / 100,
        });
      }
    }
  });
}

/**
 * Updates a transaction's category and trains/updates the local rule engine on override.
 */
export async function overrideTransactionCategory(
  txId: string,
  category: string,
  subcategory: string,
  learnRule = true
): Promise<void> {
  await db.transaction('rw', db.transactions, db.rules, async () => {
    const tx = await db.transactions.get(txId);
    if (!tx) return;
    await db.transactions.update(txId, { category, subcategory });

    if (learnRule && tx.merchant.trim().length >= 2) {
      const pattern = tx.merchant.trim().toLowerCase();
      const existing = await db.rules.filter((r) => r.pattern.toLowerCase() === pattern).first();
      if (existing) {
        await db.rules.update(existing.id, {
          category,
          subcategory,
          learnedCount: existing.learnedCount + 1,
          priority: existing.priority + 5,
        });
      } else {
        await db.rules.put({
          id: uid('rule'),
          pattern,
          matchType: 'contains',
          category,
          subcategory,
          priority: 80,
          learnedCount: 1,
        });
      }
    }
  });
}
