import { db } from '../db/database';
import { decryptJsonPayload, encryptJsonPayload, type EncryptedPayload } from './crypto';
import type { Transaction } from '../types';

export interface FullBackupBundle {
  schema: 'traceledger-backup-v1';
  exportedAt: string;
  data: {
    accounts: unknown[];
    transactions: Transaction[];
    rules: unknown[];
    budgets: unknown[];
    goals: unknown[];
    recurringBills: unknown[];
    contacts: unknown[];
    debts: unknown[];
    fxRates: unknown[];
    settings: unknown[];
  };
}

function triggerFileDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function gatherFullBundle(): Promise<FullBackupBundle> {
  const [accounts, transactions, rules, budgets, goals, recurringBills, contacts, debts, fxRates, settings] =
    await Promise.all([
      db.accounts.toArray(),
      db.transactions.toArray(),
      db.rules.toArray(),
      db.budgets.toArray(),
      db.goals.toArray(),
      db.recurringBills.toArray(),
      db.contacts.toArray(),
      db.debts.toArray(),
      db.fxRates.toArray(),
      db.settings.toArray(),
    ]);

  return {
    schema: 'traceledger-backup-v1',
    exportedAt: new Date().toISOString(),
    data: {
      accounts,
      transactions,
      rules,
      budgets,
      goals,
      recurringBills,
      contacts,
      debts,
      fxRates,
      settings,
    },
  };
}

export async function exportEncryptedBackup(passphrase: string): Promise<void> {
  const bundle = await gatherFullBundle();
  const encrypted = await encryptJsonPayload(bundle, passphrase);
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    `traceledger-encrypted-${dateTag}.tlbackup.json`,
    JSON.stringify(encrypted, null, 2),
    'application/json'
  );
}

export async function exportCsvLedger(taxOnly = false): Promise<void> {
  const [txs, accounts] = await Promise.all([db.transactions.toArray(), db.accounts.toArray()]);
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const rows = txs
    .filter((t) => (!taxOnly ? true : t.isTaxDeductible || t.isReimbursable))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = [
    'ID',
    'Date',
    'Type',
    'Merchant',
    'Category',
    'Subcategory',
    'Amount',
    'Currency',
    'FX_Rate_To_Base',
    'Base_Amount',
    'Account',
    'Tax_Deductible',
    'Reimbursable',
    'Tags',
    'Note',
  ].join(',');

  const lines = rows.map((t) =>
    [
      esc(t.id),
      esc(t.timestamp),
      esc(t.type),
      esc(t.merchant),
      esc(t.category),
      esc(t.subcategory),
      t.amount.toFixed(2),
      esc(t.currency),
      t.fxRateToBase.toFixed(6),
      t.baseAmount.toFixed(2),
      esc(accMap.get(t.accountId) ?? t.accountId),
      t.isTaxDeductible ? 'YES' : 'NO',
      t.isReimbursable ? 'YES' : 'NO',
      esc(t.tags.join(';')),
      esc(t.note),
    ].join(',')
  );

  const dateTag = new Date().toISOString().slice(0, 10);
  const prefix = taxOnly ? 'traceledger-audit-tax-reimbursement' : 'traceledger-transactions';
  triggerFileDownload(`${prefix}-${dateTag}.csv`, [header, ...lines].join('\n'), 'text/csv;charset=utf-8');
}

export async function exportAuditHtmlReport(baseCurrency: string): Promise<void> {
  const [txs, accounts] = await Promise.all([db.transactions.toArray(), db.accounts.toArray()]);
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const flagged = txs
    .filter((t) => t.isTaxDeductible || t.isReimbursable)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const totalTax = flagged.filter((t) => t.isTaxDeductible).reduce((s, t) => s + t.baseAmount, 0);
  const totalReimb = flagged.filter((t) => t.isReimbursable).reduce((s, t) => s + t.baseAmount, 0);

  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>TraceLedger Audit Report</title>
<style>body{font-family:system-ui,sans-serif;padding:24px;color:#111;background:#fff}
h1{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #d1d5db;padding:8px 10px;text-align:left;font-size:13px}
th{background:#f3f4f6}.kpi{display:flex;gap:16px;margin:16px 0}
.box{border:1px solid #d1d5db;border-radius:8px;padding:12px 16px}</style></head>
<body>
<h1>TraceLedger Audit-Ready Tax & Reimbursement Statement</h1>
<p>Generated locally on ${new Date().toLocaleString()} · Base Currency: ${baseCurrency}</p>
<div class="kpi">
  <div class="box"><strong>Tax-Deductible Total:</strong> ${baseCurrency} ${totalTax.toFixed(2)}</div>
  <div class="box"><strong>Reimbursable Total:</strong> ${baseCurrency} ${totalReimb.toFixed(2)}</div>
  <div class="box"><strong>Flagged Entries:</strong> ${flagged.length}</div>
</div>
<table><thead><tr><th>Date</th><th>Merchant</th><th>Category</th><th>Account</th><th>Tax</th><th>Reimb.</th><th>Original</th><th>Base (${baseCurrency})</th><th>Note</th></tr></thead>
<tbody>
${flagged
  .map(
    (t) =>
      `<tr><td>${t.timestamp.slice(0, 10)}</td><td>${t.merchant}</td><td>${t.category} / ${t.subcategory}</td><td>${accMap.get(t.accountId) ?? t.accountId}</td><td>${t.isTaxDeductible ? 'Yes' : '-'}</td><td>${t.isReimbursable ? 'Yes' : '-'}</td><td>${t.currency} ${t.amount.toFixed(2)}</td><td>${t.baseAmount.toFixed(2)}</td><td>${t.note}</td></tr>`
  )
  .join('')}
</tbody></table></body></html>`;

  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(`traceledger-audit-report-${dateTag}.html`, html, 'text/html;charset=utf-8');
}

export async function restoreFromBackupFile(
  rawText: string,
  passphrase?: string
): Promise<{ transactions: number; accounts: number }> {
  const parsed = JSON.parse(rawText) as Partial<EncryptedPayload & FullBackupBundle>;
  let bundle: FullBackupBundle;

  if (parsed.format === 'traceledger-encrypted-v1') {
    if (!passphrase) {
      throw new Error('PASSPHRASE_REQUIRED');
    }
    bundle = await decryptJsonPayload<FullBackupBundle>(parsed as EncryptedPayload, passphrase);
  } else if (parsed.schema === 'traceledger-backup-v1' && parsed.data) {
    bundle = parsed as FullBackupBundle;
  } else {
    throw new Error('Unrecognized TraceLedger backup format.');
  }

  const d = bundle.data;
  await db.transaction(
    'rw',
    [db.accounts, db.transactions, db.rules, db.budgets, db.goals, db.recurringBills, db.contacts, db.debts, db.fxRates, db.settings],
    async () => {
      await Promise.all([
        db.accounts.clear(),
        db.transactions.clear(),
        db.rules.clear(),
        db.budgets.clear(),
        db.goals.clear(),
        db.recurringBills.clear(),
        db.contacts.clear(),
        db.debts.clear(),
        db.fxRates.clear(),
        db.settings.clear(),
      ]);
      if (d.accounts?.length) await db.accounts.bulkPut(d.accounts as never[]);
      if (d.transactions?.length) await db.transactions.bulkPut(d.transactions);
      if (d.rules?.length) await db.rules.bulkPut(d.rules as never[]);
      if (d.budgets?.length) await db.budgets.bulkPut(d.budgets as never[]);
      if (d.goals?.length) await db.goals.bulkPut(d.goals as never[]);
      if (d.recurringBills?.length) await db.recurringBills.bulkPut(d.recurringBills as never[]);
      if (d.contacts?.length) await db.contacts.bulkPut(d.contacts as never[]);
      if (d.debts?.length) await db.debts.bulkPut(d.debts as never[]);
      if (d.fxRates?.length) await db.fxRates.bulkPut(d.fxRates as never[]);
      if (d.settings?.length) await db.settings.bulkPut(d.settings as never[]);
    }
  );

  return {
    transactions: d.transactions?.length ?? 0,
    accounts: d.accounts?.length ?? 0,
  };
}
