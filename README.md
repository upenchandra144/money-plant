# Money Plant

A calm, private family finance web application built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui v4**, **Recharts**, **React Hook Form**, **Zod**, **date-fns**, **SheetJS (`xlsx`)**, and **Supabase** (`@supabase/supabase-js` + `@supabase/ssr`).

Money Plant keeps two financial modules strictly independent:
- **Expense Tracker** — Shared family ledger in INR (`₹`) with normalized family item autocomplete, member attribution (`Paid by`), and `Personal` vs `Family / Shared` classification. No categories, budgets, or payment methods.
- **Wealth & Portfolio Tracker** — Strictly private, owner-only income, cash adjustments, assets (NSE/BSE stocks, ETFs, Indian mutual funds), atomic Buy/Sell trades with moving weighted-average cost & realised P&L, derived cash balance, manual price history, and snapshot-based net-worth growth.

---

## Pages Implemented

| Route | Page | Description |
| --- | --- | --- |
| `/login`, `/signup`, `/forgot-password`, `/reset-password` | Auth | Supabase cookie-based authentication & password recovery |
| `/onboarding` | Family Setup | Create a family workspace (Admin) or accept an invitation link |
| `/invite/[token]` | Invite Preview | Validate and accept cryptographically hashed single-use invites |
| `/` | Main Dashboard | Independent Expense Overview & Wealth Overview with `FeaturedMetricCard` |
| `/expenses` | Expenses | Real CRUD, search, filters, normalized autocomplete, responsive table/cards |
| `/expenses/reports` | Expense Reports | Complete database-backed analytics, 6 filters, working **CSV** and **Excel (`.xlsx`)** exports |
| `/wealth` | Wealth Overview | Featured net worth, derived cash, cash adjustments, allocation & snapshot growth chart |
| `/wealth/income` | Income | Featured total income, monthly/avg cards, source-wise breakdown, real CRUD |
| `/wealth/investments` | Investments | Holdings & transaction history, Add Asset (`scheme_code`, `isin`), atomic Buy/Sell RPC |
| `/wealth/price-review` | Price Review | Real stored asset prices, manual price update (`source = 'Manual'`), `price_history` audit log |
| `/family` | Family | Roster (display names only), Admin invite link generator/copy/revoke, workspace rename |
| `/settings` | Settings | Display name update, INR / `Asia/Kolkata` defaults, compact notation, password reset, sign out |

---

## Setup & Migrations

1. Copy `.env.example` to `.env.local` and set:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key_here
   NEXT_PUBLIC_DEFAULT_CURRENCY=INR
   NEXT_PUBLIC_DEFAULT_TIMEZONE=Asia/Kolkata
   ```
2. Install dependencies & start locally:
   ```bash
   npm install
   npm run dev
   ```
3. Push version-controlled migrations in `supabase/migrations/` using the Supabase CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
4. Quality checks & unit tests:
   ```bash
   npm test
   npm run lint
   npx tsc --noEmit
   npm run build
   ```

See [AGENTS.md](./AGENTS.md), [PROJECT_SPEC.md](./PROJECT_SPEC.md), [UI_GUIDELINES.md](./UI_GUIDELINES.md), [MARKET_DATA.md](./MARKET_DATA.md), [DEPLOYMENT.md](./DEPLOYMENT.md), and [BACKUP_AND_RECOVERY.md](./BACKUP_AND_RECOVERY.md).
