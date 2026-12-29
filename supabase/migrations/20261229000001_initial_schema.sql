-- ============================================================================
-- Money Plant — Migration 001: Core Relational Schema
-- Strictly separates Expense Tracker (family-scoped) from Wealth & Portfolio
-- Tracker (individual user-scoped). All money, price, and quantity columns use
-- PostgreSQL NUMERIC (never FLOAT/DOUBLE).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper trigger function for updated_at columns
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. IDENTITY & FAMILY TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 80),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 80),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_families_updated_at
  BEFORE UPDATE ON public.families
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'Member' CHECK (role IN ('Admin', 'Member')),
  joined_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_family_members_family_id
  ON public.family_members(family_id);

CREATE TABLE IF NOT EXISTS public.family_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'Member' CHECK (role IN ('Admin', 'Member')),
  invited_email text CHECK (invited_email IS NULL OR char_length(btrim(invited_email)) > 3),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  used_at timestamptz,
  used_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_family_invites_family_id
  ON public.family_invites(family_id);
CREATE INDEX IF NOT EXISTS idx_family_invites_expires_at
  ON public.family_invites(expires_at);

-- ----------------------------------------------------------------------------
-- 2. EXPENSE TRACKER TABLES (Family-scoped; Personal / Shared is classification)
-- Strictly NO categories, budgets, or payment methods.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.expense_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  normalized_name text GENERATED ALWAYS AS (
    lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))
  ) STORED,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_expense_items_family_id
  ON public.expense_items(family_id);

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  expense_date date NOT NULL,
  item_id uuid REFERENCES public.expense_items(id) ON DELETE SET NULL,
  item_name text NOT NULL CHECK (char_length(btrim(item_name)) BETWEEN 1 AND 80),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  paid_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  expense_type text NOT NULL CHECK (expense_type IN ('Personal', 'Family / Shared')),
  note text CHECK (note IS NULL OR char_length(note) <= 240),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_family_date
  ON public.expenses(family_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_paid_by
  ON public.expenses(paid_by);
CREATE INDEX IF NOT EXISTS idx_expenses_type
  ON public.expenses(family_id, expense_type);

CREATE TRIGGER trg_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. WEALTH & PORTFOLIO TABLES (Strictly individual user-scoped)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.income_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  income_date date NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  source text NOT NULL CHECK (char_length(btrim(source)) BETWEEN 1 AND 80),
  note text CHECK (note IS NULL OR char_length(note) <= 240),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_income_entries_user_date
  ON public.income_entries(user_id, income_date DESC);

CREATE TABLE IF NOT EXISTS public.cash_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  adjustment_date date NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount <> 0),
  kind text NOT NULL CHECK (kind IN ('Opening Balance', 'Deposit', 'Withdrawal', 'Adjustment')),
  note text CHECK (note IS NULL OR char_length(note) <= 240),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cash_adjustments_user_date
  ON public.cash_adjustments(user_id, adjustment_date DESC);

CREATE TABLE IF NOT EXISTS public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  asset_type text NOT NULL CHECK (asset_type IN ('NSE Stock', 'BSE Stock', 'ETF', 'Mutual Fund')),
  exchange text CHECK (exchange IS NULL OR char_length(btrim(exchange)) <= 40),
  symbol text NOT NULL CHECK (char_length(btrim(symbol)) BETWEEN 1 AND 32),
  scheme_code text CHECK (scheme_code IS NULL OR char_length(btrim(scheme_code)) <= 32),
  isin text CHECK (isin IS NULL OR char_length(btrim(isin)) <= 20),
  current_price numeric(16,4) NOT NULL DEFAULT 0 CHECK (current_price >= 0),
  price_updated_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, asset_type, symbol)
);

CREATE INDEX IF NOT EXISTS idx_assets_user_id
  ON public.assets(user_id);

CREATE TRIGGER trg_assets_updated_at
  BEFORE UPDATE ON public.assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.investment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  tx_date date NOT NULL,
  tx_type text NOT NULL CHECK (tx_type IN ('Buy', 'Sell')),
  quantity numeric(18,6) NOT NULL CHECK (quantity > 0),
  executed_price numeric(16,4) NOT NULL CHECK (executed_price > 0),
  realised_pnl numeric(16,2),
  idempotency_key text NOT NULL CHECK (char_length(btrim(idempotency_key)) BETWEEN 8 AND 100),
  note text CHECK (note IS NULL OR char_length(note) <= 240),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_inv_tx_user_date
  ON public.investment_transactions(user_id, tx_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inv_tx_asset_id
  ON public.investment_transactions(asset_id);

CREATE TABLE IF NOT EXISTS public.price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  price numeric(16,4) NOT NULL CHECK (price > 0),
  valuation_date date NOT NULL,
  source text NOT NULL DEFAULT 'Manual' CHECK (char_length(btrim(source)) BETWEEN 1 AND 60),
  note text CHECK (note IS NULL OR char_length(note) <= 240),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_price_history_user_asset_date
  ON public.price_history(user_id, asset_id, valuation_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.portfolio_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  snapshot_date date NOT NULL,
  cash_balance numeric(16,2) NOT NULL DEFAULT 0,
  investment_value numeric(16,2) NOT NULL DEFAULT 0,
  total_invested numeric(16,2) NOT NULL DEFAULT 0,
  net_worth numeric(16,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_portfolio_snapshots_user_date
  ON public.portfolio_snapshots(user_id, snapshot_date ASC);
