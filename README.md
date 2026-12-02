<div align="center">

<img src="./public/icons/icon.svg" alt="TraceLedger Logo" width="96" height="96" />

# TraceLedger — Offline-First Expense Tracker & Android APK

**Zero Telemetry · 100% Offline Bundle · IndexedDB Vault · 17 Touch-Interactive Charts · Capacitor Android**

[Overview](#overview) · [Architecture](#architecture) · [17 Interactive Charts](#17-interactive-charts) · [Security & Privacy](#security--privacy) · [Accounts & Lending](#accounts-cards-cash--lending) · [APK & Zorin OS Build](#android-apk--zorin-os-build) · [Project Structure](#project-structure)

</div>

> [!IMPORTANT]
> **Strict Zero-Network Guarantee:** TraceLedger ships **zero** external font links, **zero** CDNs, **zero** analytics/tracking SDKs, and removes `android.permission.INTERNET` from [`AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml) so Android enforces offline isolation at the OS level.

---

## Overview

TraceLedger is a local-first personal finance, expense tracking, lending ledger, and analytics application designed with a dark obsidian (`#0B0C10`) and electric cobalt (`#2E6BFF`) mobile interface. All financial records persist locally on-device in **IndexedDB** (via Dexie.js), with all fonts (`@fontsource/inter`, `@fontsource/plus-jakarta-sans`), icons (`lucide-react`), and interactive SVG charts bundled directly inside `dist/`.

### Capability Checklist

- [x] **Zero Telemetry & No Tracking SDKs** — Enforced via Content Security Policy (`connect-src 'self'`), offline Service Worker (`public/sw.js`), and Android manifest hardening.
- [x] **Frictionless Entry** — Quick-add bottom sheet for Expenses, Income, Transfers, Multi-Person Splits, Recurring Bills, and Lend/Borrow entries.
- [x] **Multi-Currency with Cached Offline FX** — Editable offline exchange rates (`USD`, `INR`, `EUR`, `GBP`, `AED`, `SGD`, `JPY`, `CAD`, `AUD`) in [`currency.ts`](src/utils/currency.ts).
- [x] **On-Device Smart Categorization & Rules** — Local rule engine + token-similarity scorer that learns from manual category overrides in [`categorizer.ts`](src/utils/categorizer.ts).
- [x] **Multiple Accounts, Custom Bank Logos, Credit Cards & Cash** — Card-like UI with revealable digits & utilization bar, uploadable bank images (e.g., State Bank of India), and dedicated Physical Cash wallets.
- [x] **Multiple Lenders & Borrowers** — Track money owed to you and money you owe, split bills with borrowers, and log settlements.
- [x] **17 Touch-Interactive Charts** — Built for Android touchscreens with tap-to-drill-down, horizontal touch scrubbing, pinch/slider zoom, and `history.pushState` / `popstate` hardware Back support.
- [x] **Bulletproof Encrypted Backups & Tax Exports** — PBKDF2 + AES-256-GCM encrypted `.tlbackup.json` export/restore, full CSV export, and audit-ready Tax & Reimbursement HTML/CSV statements.

---

## Architecture

```mermaid
flowchart TB
    UI["Mobile Touch UI (React 19 + TypeScript)<br/>4-Tab Dock + Floating '+' + Bottom Sheets"]
    Back["Android Back Stack<br/>useAndroidBack (pushState / popstate)"]
    Sec["Security Layer<br/>SHA-256 PIN Lock + visibilitychange + Privacy Blur"]
    Core["Financial Engines<br/>Smart Categorizer · Offline FX · Debt Simulator"]
    DB["Dexie.js IndexedDB (TraceLedgerOfflineDB)<br/>accounts · transactions · rules · budgets · goals<br/>recurringBills · contacts · debts · fxRates · settings"]
    Vault["Backup & Audit Engine<br/>AES-256-GCM JSON · CSV · Tax/Reimb HTML"]
    Cap["Capacitor 7 Android WebView + PWA SW<br/>Offline Assets · Portrait Lock · Zero INTERNET Perm"]

    UI --> Back
    UI --> Sec
    UI --> Core
    Core --> DB
    Sec --> DB
    DB --> Vault
    UI --> Cap
```

<details>
<summary><strong>Explore: Android Hardware Back-Button & Auto-Lock Lifecycle</strong></summary>

1. **App Launch / Background Lock (`src/App.tsx`):**
   - If a 4-digit PIN hash is configured in `settings.pinHash`, [`PinLockOverlay`](src/components/WelcomeAndPinLock.tsx) blocks access on startup.
   - Listening to `document.visibilitychange` (`visibilityState === 'hidden'`) automatically re-locks the vault whenever the app moves to the background on Android.
2. **Hardware & Gesture Back Button (`src/hooks/useAndroidBack.ts`):**
   - Every bottom-sheet modal (`QuickAddSheet`, `TransactionInspectSheet`, `Add Account`, `Add Contact`, `Settle`), chart drill-down (`Donut`, `Sunburst`, `Treemap`), and non-home tab pushes a `window.history.pushState` layer.
   - Pressing the Android hardware/gesture Back button triggers `popstate` to close only the topmost sheet/drill-down instead of exiting the app.

</details>

---

## 17 Interactive Charts

All 17 charts live in [`src/components/AnalyticsView.tsx`](src/components/AnalyticsView.tsx) and support **tap-to-drill-down** or **horizontal touch scrubbing** (`onPointerDown` / `onPointerMove`), plus **Privacy Blur** masking.

<details open>
<summary><strong>1. Spending & Category Breakdown (4 Charts) — <code>SpendingCharts.tsx</code></strong></summary>

| # | Chart | Touch Interaction |
|---|---|---|
| 1 | **Drill-Down Donut / Pie Chart** | Tap any main category slice (e.g., `Food`) to morph into subcategories (`Groceries`, `Dining`, `Coffee`); tap center or Android Back to step up. |
| 2 | **Multi-Level Sunburst Chart** | Concentric rings (`Category → Subcategory → Merchant`); tap any ring arc to zoom and inspect. |
| 3 | **Interactive Treemap** | Proportional spend blocks; tap a category block to zoom into subcategories and inspect transactions. |
| 4 | **Horizontal Ranked Bar Chart** | Switch between **Top Merchants** and **Top Tags**; tap any bar to pull up every past transaction at that store. |

</details>

<details>
<summary><strong>2. Cash Flow & Income vs. Expense (3 Charts) — <code>CashFlowCharts.tsx</code></strong></summary>

| # | Chart | Touch Interaction |
|---|---|---|
| 5 | **Cash Flow Sankey Diagram** | Curved flow bands from `Income Sources → Cash Pool → Expense Categories & Net Savings`; tap any band to trace exact amounts. |
| 6 | **Diverging Cash Flow Bar Chart** | Income bars pointing up, expense bars pointing down, with a touch-scrubbable **Net Savings Line** overlay. |
| 7 | **30-Day Balance Waterfall Chart** | Step-by-step Starting Balance → Income Additions → Category Deductions → Ending Balance; tap any bar to inspect delta. |

</details>

<details>
<summary><strong>3. Budgets & Pacing (3 Charts) — <code>BudgetPacingCharts.tsx</code></strong></summary>

| # | Chart | Touch Interaction |
|---|---|---|
| 8 | **Cumulative Spending Pace (Burn-Up)** | Scrub horizontally day-by-day against the dashed **Ideal Linear Budget** line and prior 30-day **Ghost Curve**. |
| 9 | **Bullet Charts (Budget vs. Actual)** | Compact category bars showing actual spend, ideal today pace dot, and monthly target cap; tap to inspect category transactions. |
| 10 | **Semi-Circular Utilization Gauge** | Dynamic green → amber → red threshold arc with live **Daily Safe-to-Spend** readout. |

</details>

<details>
<summary><strong>4. Time-Based & Behavioral Trends (4 Charts) — <code>BehavioralCharts.tsx</code></strong></summary>

| # | Chart | Touch Interaction |
|---|---|---|
| 11 | **Calendar Spend Heatmap** | 12-week GitHub-style daily intensity grid; tap any day for transactions or toggle **Zero-Spend Streaks**. |
| 12 | **Stacked Bar + Moving Average** | Monthly/Weekly toggle, toggleable category legend pills, moving average line, and pinch/slider zoom (`3–12` periods). |
| 13 | **Day-of-Week & Time-of-Day Matrix / Radar** | Toggle between a 7×4 behavioral heatmap and a 7-day **Radar Chart** to spot Friday night splurges or weekday lunch habits. |
| 14 | **Scatter / Bubble Outlier Detector** | Plots transactions by date vs. amount with statistical outlier threshold; tap any bubble to inspect or exclude it from averages. |

</details>

<details>
<summary><strong>5. Subscriptions, Debt & Net Worth (3 Charts) — <code>NetWorthDebtCharts.tsx</code></strong></summary>

| # | Chart | Touch Interaction |
|---|---|---|
| 15 | **Subscription & Bill Timeline** | Monthly timeline with bubbles sized by bill amount; tap any recurring bill to **simulate canceling** and view annual savings. |
| 16 | **Net Worth & Balance Area Chart** | Stacked area graph of Assets vs. Liabilities with touch-scrubbable milestone markers. |
| 17 | **Debt Payoff Projection Curve** | Extra monthly payment slider comparing **Snowball** vs. **Avalanche** payoff timelines and interest saved. |

</details>

---

## Security & Privacy

<details>
<summary><strong>Inspect Local Cryptography, PIN Hashing & Encrypted Backups</strong></summary>

| Mechanism | Implementation | File |
|---|---|---|
| **4-Digit App PIN** | Salted SHA-256 via `crypto.subtle.digest` with deterministic pure-JS SHA-256 fallback | [`src/utils/crypto.ts`](src/utils/crypto.ts) |
| **Encrypted JSON Export** | Passphrase-derived `PBKDF2-SHA256` (120,000 iterations) + `AES-256-GCM` (`.tlbackup.json`) | [`src/utils/backup.ts`](src/utils/backup.ts) |
| **CSV & Audit Statements** | Full CSV ledger + Tax-Deductible & Reimbursable CSV / printable HTML statement | [`src/utils/backup.ts`](src/utils/backup.ts) |
| **Privacy Blur Toggle** | Top-bar eye button masking all currency figures across cards, rows, KPIs, and charts | [`src/components/HomeDashboard.tsx`](src/components/HomeDashboard.tsx) |
| **OS-Level Offline Sandbox** | CSP `connect-src 'self'`, Service Worker external block, zero `INTERNET` permission in APK | [`index.html`](index.html), [`AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml) |

</details>

---

## Accounts, Cards, Cash & Lending

- **Credit Cards:** Horizontal card carousel with masked numbers (`**** 7860`), reveal toggle, expiry date, network badge (`VISA`, `Mastercard`, `RuPay`, `Amex`), and credit limit utilization bar.
- **Bank Accounts with Custom Logos:** Upload any local bank image/logo (e.g., **State Bank of India** PNG/JPG/SVG) — automatically downscaled via an offscreen `<canvas>` to `128×128` DataURL in IndexedDB — or choose built-in SBI, HDFC, ICICI, and Cash presets ([`AccountLogo.tsx`](src/components/AccountLogo.tsx)).
- **Cash Option:** Dedicated Physical Cash Wallet account type for cash-on-hand tracking.
- **Lenders & Borrowers:** Add multiple lenders (you owe) and borrowers (owe you), auto-generate borrower receivables from split expenses, and settle balances directly into any account ([`WalletAndContactsView.tsx`](src/components/WalletAndContactsView.tsx)).

---

## Android APK & Zorin OS Build

You do **not** need Android Studio or a local Android SDK installed on Zorin OS. Pushing to `main` automatically builds both APKs via [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml).

<details open>
<summary><strong>Option A: Download APK from GitHub Actions (No Local Android SDK)</strong></summary>

1. Open the **Actions** tab on GitHub for [`Dhruv-xetsef/traceledger-expense`](https://github.com/Dhruv-xetsef/traceledger-expense/actions).
2. Select the latest **Build Android APK** workflow run.
3. Download the **`TraceLedger-APKs`** artifact zip containing:
   - `debug/app-debug.apk` — Ready to sideload/install immediately on any Android device.
   - `release/app-release-unsigned.apk` — Ready to sign with your release keystore via `apksigner`.

</details>

<details>
<summary><strong>Option B: Local Development & Offline Bundle Verification on Zorin OS</strong></summary>

```bash
# Install dependencies (fonts, Lucide icons, Dexie, Capacitor bundled locally)
npm install

# Run local dev server
npm run dev

# Type-check + build 100% offline bundle into dist/
npm run build

# Verify zero external CDN/tracking URLs in dist/
grep -rnE "https?://(fonts\.|cdn\.|unpkg\.|jsdelivr\.|googleapis\.|googletagmanager\.|analytics\.)" dist/

# Sync web assets into Capacitor Android project
npx cap sync android
```

</details>

---

## Project Structure

<details>
<summary><strong>View Complete File Map</strong></summary>

```text
expense-tracker/
├── .github/workflows/build-apk.yml   # Automated Android 35 APK build CI
├── android/                          # Capacitor Android native project (no INTERNET perm)
├── public/
│   ├── icons/                        # Local SVG & PNG PWA launcher icons
│   ├── manifest.json                 # Standalone portrait PWA manifest
│   └── sw.js                         # Offline-first same-origin Service Worker
├── src/
│   ├── components/
│   │   ├── charts/
│   │   │   ├── BehavioralCharts.tsx  # Charts 11–14
│   │   │   ├── BudgetPacingCharts.tsx# Charts 8–10
│   │   │   ├── CashFlowCharts.tsx    # Charts 5–7
│   │   │   ├── NetWorthDebtCharts.tsx# Charts 15–17
│   │   │   └── SpendingCharts.tsx    # Charts 1–4
│   │   ├── AccountLogo.tsx           # Custom uploaded logos + SBI/HDFC/ICICI/Cash SVG
│   │   ├── AnalyticsView.tsx         # 5-section analytics hub
│   │   ├── HomeDashboard.tsx         # Main card carousel, quick actions & recent pills
│   │   ├── QuickAddSheet.tsx         # Frictionless entry, splits, recurring & smart tags
│   │   ├── TransactionInspectSheet.tsx# Drill-down inspector & category override
│   │   ├── VaultAndPlanView.tsx      # Budgets, goals, rules, FX, PIN & encrypted backups
│   │   ├── WalletAndContactsView.tsx # Cards, bank accounts, cash & lenders/borrowers
│   │   └── WelcomeAndPinLock.tsx     # Dotted-map onboarding & SHA-256 PIN keypad
│   ├── db/
│   │   ├── database.ts               # Dexie IndexedDB schema & atomic balance helpers
│   │   └── seed.ts                   # Multi-month sample ledger & offline FX rates
│   ├── hooks/
│   │   ├── useAndroidBack.ts         # history.pushState / popstate Back button sync
│   │   └── useDexieQuery.ts          # Reactive Dexie liveQuery hook
│   ├── utils/
│   │   ├── backup.ts                 # Encrypted JSON, CSV & Tax Audit HTML exports
│   │   ├── categorizer.ts            # Local rules + on-device token similarity scorer
│   │   ├── crypto.ts                 # SHA-256 PIN hashing & PBKDF2/AES-256-GCM
│   │   └── currency.ts               # Multi-currency formatting & offline FX rates
│   ├── App.tsx
│   ├── index.css                     # Bundled @fontsource fonts & safe-area styles
│   ├── main.tsx
│   └── types.ts
├── capacitor.config.json
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts                    # Configured with base: './'
```

</details>
