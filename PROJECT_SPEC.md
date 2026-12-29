# Money Plant — Project Specification (Milestone 2)

## Architecture

- **Framework**: Next.js 16.5.3 (App Router, `cacheComponents: true`, `src/proxy.ts` replacing deprecated `middleware.ts`).
- **Database & Auth**: Supabase PostgreSQL + Cookie-based SSR Auth (`@supabase/ssr`).
- **Locale**: INR (`₹`, `en-IN` numbering) and `Asia/Kolkata` date interpretation (`src/lib/date.ts`).

## Database Schema (`supabase/migrations/`)

1. `profiles` — Public-within-family display name & avatar URL (no private emails).
2. `families` — Workspace name, INR currency, `Asia/Kolkata` timezone.
3. `family_members` — Links users (unique 1 family per account) with `Admin` / `Member` role.
4. `family_invites` — Single-use invites storing SHA-256 `token_hash` only, 7-day default expiry, optional email restriction.
5. `expense_items` — Family-scoped autocomplete catalog with generated `normalized_name` unique index.
6. `expenses` — Exact 6 fields (`expense_date`, `item_name`/`item_id`, `amount`, `paid_by`, `expense_type`, optional `note`). No categories, budgets, or payment methods.
7. `income_entries` — Owner-only inflows (`income_date`, `amount`, `source`, optional `note`).
8. `cash_adjustments` — Owner-only opening balances, deposits, withdrawals, adjustments.
9. `assets` — Owner-only NSE/BSE stocks, ETFs, mutual funds (`symbol`, `exchange`, `scheme_code`, `isin`, `current_price`).
10. `investment_transactions` — Immutable Buy/Sell ledger with `NUMERIC(18,6)` quantity, `realised_pnl`, and `idempotency_key`.
11. `price_history` — Manual price audit trail (`source = 'Manual'`).
12. `portfolio_snapshots` — Derived historical cash, investment value, invested cost, and net worth.

### Migration 003 — Accurate Mutual Fund Accounting
- `assets.plan_option` (`Direct Growth` | `Regular Growth` | `Direct IDCW` | `Regular IDCW` | `Other`) + required `scheme_code` partial unique index `(user_id, upper(btrim(scheme_code)))` for Mutual Funds so distinct plans/options never merge.
- `NUMERIC(18,6)` precision on prices/NAVs and quantities/units; `gross_amount`, `charges`, `net_amount`, `allotment_date`, `estimated_quantity`, and `is_confirmed` on `investment_transactions`.
- Atomic RPCs: `record_mf_purchase`, `record_mf_redemption`, `confirm_mutual_fund_transaction`, and internal `recompute_asset_realised_pnl`.
- Exact decimal engine (`src/lib/mf-accounting.ts` using `decimal.js`) covered by unit tests (`npm test`). Portfolio tracking only — not an official tax computation.

## Row Level Security & Atomic RPCs

- RLS enabled on all 12 tables with non-recursive `SECURITY DEFINER` helpers (`get_my_family_id`, `is_family_admin`, `is_member_of_family`).
- Expenses: all family members read all family expenses; members edit/delete own created expenses; Admins edit/delete all.
- Wealth tables: strictly `user_id = auth.uid()` isolation.
- RPCs: `create_family_workspace`, `create_family_invite`, `get_invite_preview`, `accept_family_invite`, `record_investment_transaction`, `update_asset_manual_price`, `refresh_portfolio_snapshot`.

## Milestone 3 Roadmap

- Automated market price fetching (Yahoo Finance / MFapi) feeding the Price Review queue.
