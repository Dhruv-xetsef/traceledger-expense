export type AccountType = 'credit_card' | 'bank' | 'cash';

export interface Account {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  currency: string;
  balance: number;
  creditLimit?: number;
  last4?: string;
  expiry?: string;
  network?: 'VISA' | 'Mastercard' | 'RuPay' | 'Amex' | 'Bank' | 'Cash';
  logoPreset?: 'sbi' | 'hdfc' | 'icici' | 'axis' | 'chase' | 'cash' | 'custom';
  logoDataUrl?: string;
  accentColor: string;
  createdAt: string;
}

export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'lend'
  | 'borrow'
  | 'repay_lender'
  | 'collect_borrower';

export interface SplitShare {
  contactId: string;
  name: string;
  amount: number;
  settled: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: string;
  fxRateToBase: number;
  baseAmount: number;
  merchant: string;
  category: string;
  subcategory: string;
  tags: string[];
  accountId: string;
  toAccountId?: string;
  contactId?: string;
  splits?: SplitShare[];
  note: string;
  timestamp: string;
  isTaxDeductible: boolean;
  isReimbursable: boolean;
  excludeFromOutliers?: boolean;
  recurringId?: string;
}

export interface CategoryRule {
  id: string;
  pattern: string;
  matchType: 'contains' | 'startsWith' | 'regex';
  category: string;
  subcategory: string;
  priority: number;
  learnedCount: number;
}

export interface Budget {
  id: string;
  category: string;
  monthlyLimit: number;
  alertThresholdPct: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  color: string;
}

export interface RecurringBill {
  id: string;
  name: string;
  merchant: string;
  amount: number;
  currency: string;
  category: string;
  subcategory: string;
  accountId: string;
  cadence: 'weekly' | 'monthly' | 'yearly';
  dayOfMonth: number;
  nextDueDate: string;
  active: boolean;
  simulatedCancel?: boolean;
}

export interface Contact {
  id: string;
  name: string;
  role: 'lender' | 'borrower' | 'both';
  note: string;
  color: string;
  createdAt: string;
}

export interface DebtItem {
  id: string;
  name: string;
  balance: number;
  apr: number;
  minPayment: number;
  accountId?: string;
}

export interface FxRate {
  currency: string;
  symbol: string;
  name: string;
  ratePerUSD: number;
  updatedAt: string;
}

export interface AppSettings {
  id: 'main';
  profileName: string;
  baseCurrency: string;
  pinHash: string | null;
  privacyBlur: boolean;
  onboarded: boolean;
  autoLockOnHide: boolean;
}

export const CATEGORY_TREE: Record<string, { color: string; subcategories: string[] }> = {
  Food: {
    color: '#3b82f6',
    subcategories: ['Groceries', 'Dining', 'Coffee', 'Delivery'],
  },
  Transport: {
    color: '#06b6d4',
    subcategories: ['Fuel', 'Transit', 'Rideshare', 'Flights'],
  },
  Housing: {
    color: '#8b5cf6',
    subcategories: ['Rent', 'Utilities', 'Internet', 'Maintenance'],
  },
  Shopping: {
    color: '#f59e0b',
    subcategories: ['Electronics', 'Apparel', 'Home', 'Gifts'],
  },
  Bills: {
    color: '#ec4899',
    subcategories: ['Subscriptions', 'Mobile', 'Insurance', 'Taxes'],
  },
  Health: {
    color: '#10b981',
    subcategories: ['Pharmacy', 'Clinic', 'Fitness', 'Dental'],
  },
  Leisure: {
    color: '#6366f1',
    subcategories: ['Streaming', 'Games', 'Events', 'Travel'],
  },
  Income: {
    color: '#22c55e',
    subcategories: ['Salary', 'Freelance', 'Refunds', 'Dividends'],
  },
  Transfers: {
    color: '#64748b',
    subcategories: ['Internal', 'Savings', 'Lending', 'Repayment'],
  },
};

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Refunds', 'Dividends'];
