import { db } from './database';
import { DEFAULT_FX_RATES } from '../utils/currency';
import type {
  Account,
  AppSettings,
  Budget,
  CategoryRule,
  Contact,
  DebtItem,
  RecurringBill,
  SavingsGoal,
  Transaction,
} from '../types';

function daysAgoIso(daysAgo: number, hour = 13, minute = 20): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export async function ensureSeeded(): Promise<void> {
  const existingSettings = await db.settings.get('main');
  if (existingSettings) return;

  const settings: AppSettings = {
    id: 'main',
    profileName: 'ROBERT',
    baseCurrency: 'USD',
    pinHash: null, // User can set 4-digit PIN in onboarding or Vault settings
    privacyBlur: false,
    onboarded: false,
    autoLockOnHide: true,
  };

  const accounts: Account[] = [
    {
      id: 'acc_visa',
      name: 'Sapphire Reserve',
      institution: 'Visa Platinum',
      type: 'credit_card',
      currency: 'USD',
      balance: 16786.0,
      creditLimit: 25000,
      last4: '7860',
      expiry: '10/28',
      network: 'VISA',
      logoPreset: 'chase',
      accentColor: '#2e6bff',
      createdAt: daysAgoIso(365),
    },
    {
      id: 'acc_sbi',
      name: 'State Bank of India',
      institution: 'SBI Savings',
      type: 'bank',
      currency: 'INR',
      balance: 284500,
      last4: '4419',
      network: 'Bank',
      logoPreset: 'sbi',
      accentColor: '#1d4ed8',
      createdAt: daysAgoIso(300),
    },
    {
      id: 'acc_hdfc_cc',
      name: 'Millennia Card',
      institution: 'HDFC Bank',
      type: 'credit_card',
      currency: 'USD',
      balance: 3420.5,
      creditLimit: 8000,
      last4: '9104',
      expiry: '06/29',
      network: 'Mastercard',
      logoPreset: 'hdfc',
      accentColor: '#6366f1',
      createdAt: daysAgoIso(240),
    },
    {
      id: 'acc_cash',
      name: 'Physical Cash Wallet',
      institution: 'On-Hand Cash',
      type: 'cash',
      currency: 'USD',
      balance: 640.0,
      network: 'Cash',
      logoPreset: 'cash',
      accentColor: '#10b981',
      createdAt: daysAgoIso(400),
    },
  ];

  const contacts: Contact[] = [
    {
      id: 'con_floyd',
      name: 'Floyd Miles',
      role: 'borrower',
      note: 'Design gear & dinner split',
      color: '#3b82f6',
      createdAt: daysAgoIso(60),
    },
    {
      id: 'con_devon',
      name: 'Devon Lane',
      role: 'lender',
      note: 'Shared studio lease advance',
      color: '#8b5cf6',
      createdAt: daysAgoIso(45),
    },
    {
      id: 'con_arjun',
      name: 'Arjun Mehta',
      role: 'both',
      note: 'Trip & flight split partner',
      color: '#06b6d4',
      createdAt: daysAgoIso(30),
    },
    {
      id: 'con_elena',
      name: 'Elena Rostova',
      role: 'borrower',
      note: 'Concert tickets',
      color: '#f59e0b',
      createdAt: daysAgoIso(18),
    },
  ];

  const rules: CategoryRule[] = [
    { id: 'rule_1', pattern: 'whole foods', matchType: 'contains', category: 'Food', subcategory: 'Groceries', priority: 90, learnedCount: 4 },
    { id: 'rule_2', pattern: 'trader joe', matchType: 'contains', category: 'Food', subcategory: 'Groceries', priority: 90, learnedCount: 3 },
    { id: 'rule_3', pattern: 'starbucks', matchType: 'contains', category: 'Food', subcategory: 'Coffee', priority: 95, learnedCount: 6 },
    { id: 'rule_4', pattern: 'blue bottle', matchType: 'contains', category: 'Food', subcategory: 'Coffee', priority: 95, learnedCount: 2 },
    { id: 'rule_5', pattern: 'uber', matchType: 'contains', category: 'Transport', subcategory: 'Rideshare', priority: 88, learnedCount: 5 },
    { id: 'rule_6', pattern: 'shell', matchType: 'contains', category: 'Transport', subcategory: 'Fuel', priority: 85, learnedCount: 2 },
    { id: 'rule_7', pattern: 'netflix', matchType: 'contains', category: 'Leisure', subcategory: 'Streaming', priority: 92, learnedCount: 3 },
    { id: 'rule_8', pattern: 'spotify', matchType: 'contains', category: 'Leisure', subcategory: 'Streaming', priority: 92, learnedCount: 3 },
    { id: 'rule_9', pattern: 'apple', matchType: 'contains', category: 'Shopping', subcategory: 'Electronics', priority: 84, learnedCount: 2 },
    { id: 'rule_10', pattern: 'coned', matchType: 'contains', category: 'Housing', subcategory: 'Utilities', priority: 90, learnedCount: 4 },
    { id: 'rule_11', pattern: 'cvs', matchType: 'contains', category: 'Health', subcategory: 'Pharmacy', priority: 90, learnedCount: 2 },
    { id: 'rule_12', pattern: 'aws', matchType: 'contains', category: 'Bills', subcategory: 'Subscriptions', priority: 86, learnedCount: 2 },
  ];

  const budgets: Budget[] = [
    { id: 'bud_food', category: 'Food', monthlyLimit: 900, alertThresholdPct: 80 },
    { id: 'bud_transport', category: 'Transport', monthlyLimit: 450, alertThresholdPct: 80 },
    { id: 'bud_housing', category: 'Housing', monthlyLimit: 1850, alertThresholdPct: 90 },
    { id: 'bud_shopping', category: 'Shopping', monthlyLimit: 650, alertThresholdPct: 75 },
    { id: 'bud_bills', category: 'Bills', monthlyLimit: 500, alertThresholdPct: 85 },
    { id: 'bud_leisure', category: 'Leisure', monthlyLimit: 320, alertThresholdPct: 80 },
  ];

  const goals: SavingsGoal[] = [
    { id: 'goal_1', name: 'Emergency Reserve (6M)', targetAmount: 18000, currentAmount: 12450, deadline: '2027-06-30', color: '#2e6bff' },
    { id: 'goal_2', name: 'Kyoto Autumn Trip', targetAmount: 4500, currentAmount: 2980, deadline: '2027-10-15', color: '#10b981' },
    { id: 'goal_3', name: 'Tax & Hardware Fund', targetAmount: 3200, currentAmount: 2100, deadline: '2027-04-15', color: '#f59e0b' },
  ];

  const recurringBills: RecurringBill[] = [
    { id: 'rec_1', name: 'City Loft Rent', merchant: 'Avalon Apartments', amount: 1550, currency: 'USD', category: 'Housing', subcategory: 'Rent', accountId: 'acc_visa', cadence: 'monthly', dayOfMonth: 1, nextDueDate: '2026-12-01', active: true },
    { id: 'rec_2', name: 'Fiber Gigabit Internet', merchant: 'Sonic Fiber', amount: 65, currency: 'USD', category: 'Housing', subcategory: 'Internet', accountId: 'acc_visa', cadence: 'monthly', dayOfMonth: 5, nextDueDate: '2026-12-05', active: true },
    { id: 'rec_3', name: 'Netflix 4K Plan', merchant: 'Netflix', amount: 22.99, currency: 'USD', category: 'Leisure', subcategory: 'Streaming', accountId: 'acc_hdfc_cc', cadence: 'monthly', dayOfMonth: 11, nextDueDate: '2026-12-11', active: true },
    { id: 'rec_4', name: 'Spotify Duo', merchant: 'Spotify', amount: 16.99, currency: 'USD', category: 'Leisure', subcategory: 'Streaming', accountId: 'acc_hdfc_cc', cadence: 'monthly', dayOfMonth: 14, nextDueDate: '2026-12-14', active: true },
    { id: 'rec_5', name: 'Cloud Backup & Domain', merchant: 'AWS Route53', amount: 38.5, currency: 'USD', category: 'Bills', subcategory: 'Subscriptions', accountId: 'acc_visa', cadence: 'monthly', dayOfMonth: 19, nextDueDate: '2026-12-19', active: true },
    { id: 'rec_6', name: 'Equinox Studio', merchant: 'Equinox Fitness', amount: 145, currency: 'USD', category: 'Health', subcategory: 'Fitness', accountId: 'acc_visa', cadence: 'monthly', dayOfMonth: 23, nextDueDate: '2026-12-23', active: true },
    { id: 'rec_7', name: 'Term Life Insurance', merchant: 'Acko Shield', amount: 74, currency: 'USD', category: 'Bills', subcategory: 'Insurance', accountId: 'acc_sbi', cadence: 'monthly', dayOfMonth: 27, nextDueDate: '2026-12-27', active: true },
  ];

  const debts: DebtItem[] = [
    { id: 'debt_1', name: 'HDFC Millennia Card', balance: 3420, apr: 23.9, minPayment: 140, accountId: 'acc_hdfc_cc' },
    { id: 'debt_2', name: 'Auto Upgrade Loan', balance: 6800, apr: 8.4, minPayment: 220 },
    { id: 'debt_3', name: 'Education Refinance', balance: 4950, apr: 6.2, minPayment: 135 },
  ];

  // Rich multi-month transaction dataset covering current month, prior months, outliers, splits, INR/EUR/USD, lending/borrowing
  const transactions: Transaction[] = [
    { id: 'tx_01', type: 'lend', amount: 1786.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1786.0, merchant: 'Floyd Miles', category: 'Transfers', subcategory: 'Lending', tags: ['lending', 'equipment'], accountId: 'acc_visa', contactId: 'con_floyd', note: 'Camera rig & lens split advance', timestamp: daysAgoIso(1, 18, 40), isTaxDeductible: false, isReimbursable: true },
    { id: 'tx_02', type: 'expense', amount: 590.0, currency: 'USD', fxRateToBase: 1, baseAmount: 590.0, merchant: 'Devon Lane', category: 'Housing', subcategory: 'Maintenance', tags: ['studio'], accountId: 'acc_visa', contactId: 'con_devon', note: 'Shared workspace acoustic panels', timestamp: daysAgoIso(2, 15, 10), isTaxDeductible: true, isReimbursable: false },
    { id: 'tx_03', type: 'income', amount: 5400.0, currency: 'USD', fxRateToBase: 1, baseAmount: 5400.0, merchant: 'Northstar Labs Payroll', category: 'Income', subcategory: 'Salary', tags: ['salary'], accountId: 'acc_visa', note: 'Monthly salary deposit', timestamp: daysAgoIso(3, 9, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_04', type: 'expense', amount: 142.8, currency: 'USD', fxRateToBase: 1, baseAmount: 142.8, merchant: 'Whole Foods Market', category: 'Food', subcategory: 'Groceries', tags: ['organic'], accountId: 'acc_visa', note: 'Weekly pantry restock', timestamp: daysAgoIso(3, 19, 15), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_05', type: 'expense', amount: 6.75, currency: 'USD', fxRateToBase: 1, baseAmount: 6.75, merchant: 'Blue Bottle Coffee', category: 'Food', subcategory: 'Coffee', tags: ['morning'], accountId: 'acc_cash', note: 'Oat cortado', timestamp: daysAgoIso(4, 8, 45), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_06', type: 'expense', amount: 1550.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1550.0, merchant: 'Avalon Apartments', category: 'Housing', subcategory: 'Rent', tags: ['rent', 'recurring'], accountId: 'acc_visa', recurringId: 'rec_1', note: 'December apartment rent', timestamp: daysAgoIso(5, 10, 5), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_07', type: 'expense', amount: 94.5, currency: 'USD', fxRateToBase: 1, baseAmount: 94.5, merchant: 'Osteria Mozza', category: 'Food', subcategory: 'Dining', tags: ['friday-night', 'split'], accountId: 'acc_hdfc_cc', splits: [{ contactId: 'con_arjun', name: 'Arjun Mehta', amount: 47.25, settled: false }], note: 'Friday dinner split 50/50', timestamp: daysAgoIso(6, 21, 30), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_08', type: 'expense', amount: 32.4, currency: 'USD', fxRateToBase: 1, baseAmount: 32.4, merchant: 'Uber Trip', category: 'Transport', subcategory: 'Rideshare', tags: ['commute'], accountId: 'acc_visa', note: 'Late ride home', timestamp: daysAgoIso(6, 23, 10), isTaxDeductible: false, isReimbursable: true },
    { id: 'tx_09', type: 'expense', amount: 4225.0, currency: 'INR', fxRateToBase: 1 / 84.5, baseAmount: 50.0, merchant: 'JioFiber & UPI', category: 'Housing', subcategory: 'Internet', tags: ['india', 'inr'], accountId: 'acc_sbi', note: 'Home fiber bill via SBI UPI', timestamp: daysAgoIso(7, 11, 20), isTaxDeductible: true, isReimbursable: false },
    { id: 'tx_10', type: 'income', amount: 1150.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1150.0, merchant: 'Helios Advisory', category: 'Income', subcategory: 'Freelance', tags: ['consulting', 'taxable'], accountId: 'acc_visa', note: 'Architecture audit retainer', timestamp: daysAgoIso(8, 16, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_11', type: 'expense', amount: 118.2, currency: 'USD', fxRateToBase: 1, baseAmount: 118.2, merchant: 'Trader Joes', category: 'Food', subcategory: 'Groceries', tags: ['groceries'], accountId: 'acc_visa', note: 'Produce & snacks', timestamp: daysAgoIso(9, 17, 45), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_12', type: 'expense', amount: 48.0, currency: 'USD', fxRateToBase: 1, baseAmount: 48.0, merchant: 'Shell Station', category: 'Transport', subcategory: 'Fuel', tags: ['fuel'], accountId: 'acc_cash', note: 'Tank refill', timestamp: daysAgoIso(10, 14, 15), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_13', type: 'expense', amount: 1299.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1299.0, merchant: 'Apple Store', category: 'Shopping', subcategory: 'Electronics', tags: ['workstation', 'outlier'], accountId: 'acc_visa', note: 'Mac Mini M4 Studio upgrade', timestamp: daysAgoIso(11, 13, 30), isTaxDeductible: true, isReimbursable: false },
    { id: 'tx_14', type: 'expense', amount: 54.0, currency: 'EUR', fxRateToBase: 1 / 0.94, baseAmount: 57.45, merchant: 'JetBrains EU', category: 'Bills', subcategory: 'Subscriptions', tags: ['dev-tools', 'eur'], accountId: 'acc_hdfc_cc', note: 'IDE toolbox license', timestamp: daysAgoIso(12, 10, 0), isTaxDeductible: true, isReimbursable: true },
    { id: 'tx_15', type: 'expense', amount: 22.99, currency: 'USD', fxRateToBase: 1, baseAmount: 22.99, merchant: 'Netflix', category: 'Leisure', subcategory: 'Streaming', tags: ['subscription'], accountId: 'acc_hdfc_cc', recurringId: 'rec_3', note: 'Monthly streaming', timestamp: daysAgoIso(14, 7, 30), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_16', type: 'borrow', amount: 420.0, currency: 'USD', fxRateToBase: 1, baseAmount: 420.0, merchant: 'Devon Lane', category: 'Transfers', subcategory: 'Lending', tags: ['borrow'], accountId: 'acc_cash', contactId: 'con_devon', note: 'Short-term cash float', timestamp: daysAgoIso(15, 19, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_17', type: 'expense', amount: 64.5, currency: 'USD', fxRateToBase: 1, baseAmount: 64.5, merchant: 'CVS Pharmacy', category: 'Health', subcategory: 'Pharmacy', tags: ['health'], accountId: 'acc_visa', note: 'Vitamins & prescriptions', timestamp: daysAgoIso(16, 12, 40), isTaxDeductible: true, isReimbursable: false },
    { id: 'tx_18', type: 'expense', amount: 145.0, currency: 'USD', fxRateToBase: 1, baseAmount: 145.0, merchant: 'Equinox Fitness', category: 'Health', subcategory: 'Fitness', tags: ['gym'], accountId: 'acc_visa', recurringId: 'rec_6', note: 'Monthly gym dues', timestamp: daysAgoIso(17, 6, 45), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_19', type: 'lend', amount: 240.0, currency: 'USD', fxRateToBase: 1, baseAmount: 240.0, merchant: 'Elena Rostova', category: 'Transfers', subcategory: 'Lending', tags: ['tickets'], accountId: 'acc_visa', contactId: 'con_elena', note: 'Symphony hall tickets front row', timestamp: daysAgoIso(18, 20, 15), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_20', type: 'expense', amount: 12.5, currency: 'USD', fxRateToBase: 1, baseAmount: 12.5, merchant: 'Starbucks Reserve', category: 'Food', subcategory: 'Coffee', tags: ['coffee'], accountId: 'acc_cash', note: 'Cold brew & croissant', timestamp: daysAgoIso(19, 9, 20), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_21', type: 'income', amount: 185.0, currency: 'USD', fxRateToBase: 1, baseAmount: 185.0, merchant: 'Amex Cashback Refund', category: 'Income', subcategory: 'Refunds', tags: ['refund'], accountId: 'acc_visa', note: 'Travel portal price adjustment', timestamp: daysAgoIso(21, 14, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_22', type: 'expense', amount: 168.0, currency: 'USD', fxRateToBase: 1, baseAmount: 168.0, merchant: 'ConEd Electric', category: 'Housing', subcategory: 'Utilities', tags: ['utilities'], accountId: 'acc_visa', note: 'Monthly electric statement', timestamp: daysAgoIso(22, 11, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_23', type: 'expense', amount: 88.4, currency: 'USD', fxRateToBase: 1, baseAmount: 88.4, merchant: 'Sweetgreen', category: 'Food', subcategory: 'Dining', tags: ['weekday-lunch'], accountId: 'acc_hdfc_cc', note: 'Team lunches this week', timestamp: daysAgoIso(24, 12, 50), isTaxDeductible: false, isReimbursable: true },
    { id: 'tx_24', type: 'expense', amount: 210.0, currency: 'USD', fxRateToBase: 1, baseAmount: 210.0, merchant: 'Uniqlo SoHo', category: 'Shopping', subcategory: 'Apparel', tags: ['apparel'], accountId: 'acc_visa', note: 'Winter merino layers', timestamp: daysAgoIso(26, 16, 30), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_25', type: 'transfer', amount: 500.0, currency: 'USD', fxRateToBase: 1, baseAmount: 500.0, merchant: 'Savings Vault Transfer', category: 'Transfers', subcategory: 'Savings', tags: ['savings'], accountId: 'acc_visa', toAccountId: 'acc_cash', note: 'Emergency reserve cash top-up', timestamp: daysAgoIso(28, 10, 0), isTaxDeductible: false, isReimbursable: false },

    // Last month (-31 to -59 days) for Burn-Up Ghost Curve, Cash Flow, Stacked Bars, & Behavioral Trends
    { id: 'tx_26', type: 'income', amount: 5400.0, currency: 'USD', fxRateToBase: 1, baseAmount: 5400.0, merchant: 'Northstar Labs Payroll', category: 'Income', subcategory: 'Salary', tags: ['salary'], accountId: 'acc_visa', note: 'November salary', timestamp: daysAgoIso(33, 9, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_27', type: 'expense', amount: 1550.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1550.0, merchant: 'Avalon Apartments', category: 'Housing', subcategory: 'Rent', tags: ['rent'], accountId: 'acc_visa', note: 'November apartment rent', timestamp: daysAgoIso(35, 10, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_28', type: 'expense', amount: 265.0, currency: 'USD', fxRateToBase: 1, baseAmount: 265.0, merchant: 'Whole Foods Market', category: 'Food', subcategory: 'Groceries', tags: ['groceries'], accountId: 'acc_visa', note: 'Monthly groceries', timestamp: daysAgoIso(37, 18, 20), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_29', type: 'expense', amount: 310.0, currency: 'USD', fxRateToBase: 1, baseAmount: 310.0, merchant: 'Delta Air Lines', category: 'Transport', subcategory: 'Flights', tags: ['travel', 'friday-night'], accountId: 'acc_hdfc_cc', note: 'Regional client visit ticket', timestamp: daysAgoIso(40, 20, 45), isTaxDeductible: true, isReimbursable: true },
    { id: 'tx_30', type: 'expense', amount: 189.0, currency: 'USD', fxRateToBase: 1, baseAmount: 189.0, merchant: 'Balthazar NYC', category: 'Food', subcategory: 'Dining', tags: ['friday-night'], accountId: 'acc_visa', note: 'Anniversary dinner', timestamp: daysAgoIso(43, 21, 15), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_31', type: 'expense', amount: 145.0, currency: 'USD', fxRateToBase: 1, baseAmount: 145.0, merchant: 'Equinox Fitness', category: 'Health', subcategory: 'Fitness', tags: ['gym'], accountId: 'acc_visa', note: 'November gym dues', timestamp: daysAgoIso(47, 7, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_32', type: 'income', amount: 890.0, currency: 'USD', fxRateToBase: 1, baseAmount: 890.0, merchant: 'Vanguard Index', category: 'Income', subcategory: 'Dividends', tags: ['dividends'], accountId: 'acc_visa', note: 'Quarterly dividend payout', timestamp: daysAgoIso(51, 9, 30), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_33', type: 'expense', amount: 340.0, currency: 'USD', fxRateToBase: 1, baseAmount: 340.0, merchant: 'Target Home', category: 'Shopping', subcategory: 'Home', tags: ['home'], accountId: 'acc_hdfc_cc', note: 'Kitchen essentials', timestamp: daysAgoIso(55, 16, 10), isTaxDeductible: false, isReimbursable: false },

    // Months -2 to -5 for multi-month Stacked Bar, Moving Average, Net Worth & Diverging Cash Flow
    { id: 'tx_34', type: 'income', amount: 5800.0, currency: 'USD', fxRateToBase: 1, baseAmount: 5800.0, merchant: 'Northstar Labs Payroll', category: 'Income', subcategory: 'Salary', tags: ['salary'], accountId: 'acc_visa', note: 'October salary + bonus', timestamp: daysAgoIso(65, 9, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_35', type: 'expense', amount: 1550.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1550.0, merchant: 'Avalon Apartments', category: 'Housing', subcategory: 'Rent', tags: ['rent'], accountId: 'acc_visa', note: 'October rent', timestamp: daysAgoIso(67, 10, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_36', type: 'expense', amount: 640.0, currency: 'USD', fxRateToBase: 1, baseAmount: 640.0, merchant: 'Whole Foods Market', category: 'Food', subcategory: 'Groceries', tags: ['groceries'], accountId: 'acc_visa', note: 'October food spend', timestamp: daysAgoIso(72, 17, 30), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_37', type: 'expense', amount: 410.0, currency: 'USD', fxRateToBase: 1, baseAmount: 410.0, merchant: 'Uber & Transit', category: 'Transport', subcategory: 'Rideshare', tags: ['commute'], accountId: 'acc_visa', note: 'Monthly transit', timestamp: daysAgoIso(76, 19, 10), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_38', type: 'income', amount: 5400.0, currency: 'USD', fxRateToBase: 1, baseAmount: 5400.0, merchant: 'Northstar Labs Payroll', category: 'Income', subcategory: 'Salary', tags: ['salary'], accountId: 'acc_visa', note: 'September salary', timestamp: daysAgoIso(95, 9, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_39', type: 'expense', amount: 1550.0, currency: 'USD', fxRateToBase: 1, baseAmount: 1550.0, merchant: 'Avalon Apartments', category: 'Housing', subcategory: 'Rent', tags: ['rent'], accountId: 'acc_visa', note: 'September rent', timestamp: daysAgoIso(97, 10, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_40', type: 'expense', amount: 980.0, currency: 'USD', fxRateToBase: 1, baseAmount: 980.0, merchant: 'Apple Store', category: 'Shopping', subcategory: 'Electronics', tags: ['electronics'], accountId: 'acc_visa', note: 'Display monitor', timestamp: daysAgoIso(104, 15, 0), isTaxDeductible: true, isReimbursable: false },
    { id: 'tx_41', type: 'income', amount: 5950.0, currency: 'USD', fxRateToBase: 1, baseAmount: 5950.0, merchant: 'Northstar Labs Payroll', category: 'Income', subcategory: 'Salary', tags: ['salary'], accountId: 'acc_visa', note: 'August salary', timestamp: daysAgoIso(125, 9, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_42', type: 'expense', amount: 2290.0, currency: 'USD', fxRateToBase: 1, baseAmount: 2290.0, merchant: 'Avalon & Utilities', category: 'Housing', subcategory: 'Rent', tags: ['housing'], accountId: 'acc_visa', note: 'August housing & utilities', timestamp: daysAgoIso(127, 10, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_43', type: 'income', amount: 5400.0, currency: 'USD', fxRateToBase: 1, baseAmount: 5400.0, merchant: 'Northstar Labs Payroll', category: 'Income', subcategory: 'Salary', tags: ['salary'], accountId: 'acc_visa', note: 'July salary', timestamp: daysAgoIso(155, 9, 0), isTaxDeductible: false, isReimbursable: false },
    { id: 'tx_44', type: 'expense', amount: 2150.0, currency: 'USD', fxRateToBase: 1, baseAmount: 2150.0, merchant: 'Avalon & Dining', category: 'Housing', subcategory: 'Rent', tags: ['housing'], accountId: 'acc_visa', note: 'July housing & bills', timestamp: daysAgoIso(158, 11, 0), isTaxDeductible: false, isReimbursable: false },
  ];

  await db.transaction(
    'rw',
    [db.settings, db.accounts, db.contacts, db.rules, db.budgets, db.goals, db.recurringBills, db.debts, db.fxRates, db.transactions],
    async () => {
      await db.settings.put(settings);
      await db.accounts.bulkPut(accounts);
      await db.contacts.bulkPut(contacts);
      await db.rules.bulkPut(rules);
      await db.budgets.bulkPut(budgets);
      await db.goals.bulkPut(goals);
      await db.recurringBills.bulkPut(recurringBills);
      await db.debts.bulkPut(debts);
      await db.fxRates.bulkPut(DEFAULT_FX_RATES);
      await db.transactions.bulkPut(transactions);
    }
  );
}
