-- ============================================================================
-- Money Plant — Migration 003: Accurate Mutual Fund Accounting
-- Exact PostgreSQL NUMERIC types for NAVs, units, amounts, charges, cost basis,
-- and redemption proceeds. Keeps distinct scheme codes (Direct Growth, Regular
-- Growth, IDCW) strictly separated. Never alters historical transaction NAVs
-- when latest approved valuation NAVs are updated.
--
-- Weighted-average cost is for portfolio performance tracking only — NOT an
-- official tax computation or tax-reporting method.
-- ============================================================================

-- 1. Upgrade precision on price columns (6 decimals for MF NAVs)
ALTER TABLE public.assets
  ALTER COLUMN current_price TYPE numeric(18,6);

ALTER TABLE public.price_history
  ALTER COLUMN price TYPE numeric(18,6);

ALTER TABLE public.investment_transactions
  ALTER COLUMN executed_price TYPE numeric(18,6);

-- 2. Mutual fund plan/option & exact scheme-code uniqueness
ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS plan_option text
    CHECK (
      plan_option IS NULL
      OR plan_option IN ('Direct Growth', 'Regular Growth', 'Direct IDCW', 'Regular IDCW', 'Other')
    );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_assets_mf_scheme_code_required'
  ) THEN
    ALTER TABLE public.assets
      ADD CONSTRAINT chk_assets_mf_scheme_code_required
      CHECK (
        asset_type <> 'Mutual Fund'
        OR (scheme_code IS NOT NULL AND char_length(btrim(scheme_code)) > 0)
      );
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_assets_user_mf_scheme_code
  ON public.assets (user_id, upper(btrim(scheme_code)))
  WHERE asset_type = 'Mutual Fund' AND scheme_code IS NOT NULL;

-- 3. Add mutual fund transaction accounting columns
ALTER TABLE public.investment_transactions
  ADD COLUMN IF NOT EXISTS gross_amount numeric(16,4)
    CHECK (gross_amount IS NULL OR gross_amount > 0),
  ADD COLUMN IF NOT EXISTS charges numeric(16,4) NOT NULL DEFAULT 0
    CHECK (charges >= 0),
  ADD COLUMN IF NOT EXISTS net_amount numeric(16,4)
    CHECK (net_amount IS NULL OR net_amount >= 0),
  ADD COLUMN IF NOT EXISTS allotment_date date,
  ADD COLUMN IF NOT EXISTS estimated_quantity numeric(18,6)
    CHECK (estimated_quantity IS NULL OR estimated_quantity > 0),
  ADD COLUMN IF NOT EXISTS is_confirmed boolean NOT NULL DEFAULT false;

-- Allow owner to view & confirm MF transactions via RPC only (no direct unsafe mutations)
-- Existing RLS policy inv_tx_select_own remains active.

-- 4. Internal helper: recompute chronological weighted-avg realised_pnl & guard non-negative units
CREATE OR REPLACE FUNCTION public.recompute_asset_realised_pnl(
  p_user_id uuid,
  p_asset_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_tx record;
  v_units numeric(24,8) := 0;
  v_cost_basis numeric(24,8) := 0;
  v_avg_cost numeric(24,8) := 0;
  v_tx_cost numeric(24,8);
  v_net_proceeds numeric(24,8);
  v_cost_of_sold numeric(24,8);
  v_realised numeric(16,2);
  v_eps numeric(24,8) := 0.0000005;
BEGIN
  FOR v_tx IN
    SELECT
      id,
      tx_type,
      quantity,
      executed_price,
      gross_amount,
      charges,
      net_amount
    FROM public.investment_transactions
    WHERE user_id = p_user_id AND asset_id = p_asset_id
    ORDER BY coalesce(allotment_date, tx_date) ASC, created_at ASC, id ASC
  LOOP
    IF v_tx.tx_type = 'Buy' THEN
      v_tx_cost := coalesce(v_tx.gross_amount, (v_tx.quantity * v_tx.executed_price) + coalesce(v_tx.charges, 0));
      v_units := v_units + v_tx.quantity;
      v_cost_basis := v_cost_basis + v_tx_cost;
      IF v_units > 0 THEN
        v_avg_cost := v_cost_basis / v_units;
      END IF;

      UPDATE public.investment_transactions
      SET realised_pnl = NULL
      WHERE id = v_tx.id AND realised_pnl IS NOT NULL;
    ELSE
      IF v_tx.quantity > v_units + v_eps THEN
        RAISE EXCEPTION 'Insufficient units held on transaction %. Trying to redeem % units with only % available.',
          v_tx.id, v_tx.quantity, round(v_units, 6);
      END IF;

      v_cost_of_sold := v_tx.quantity * v_avg_cost;
      v_net_proceeds := coalesce(v_tx.net_amount, (v_tx.quantity * v_tx.executed_price) - coalesce(v_tx.charges, 0));
      v_realised := round((v_net_proceeds - v_cost_of_sold)::numeric, 2);

      v_units := greatest(0, v_units - v_tx.quantity);
      v_cost_basis := greatest(0, v_cost_basis - v_cost_of_sold);
      IF v_units <= v_eps THEN
        v_units := 0;
        v_cost_basis := 0;
        v_avg_cost := 0;
      ELSE
        v_avg_cost := v_cost_basis / v_units;
      END IF;

      UPDATE public.investment_transactions
      SET realised_pnl = v_realised
      WHERE id = v_tx.id;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.recompute_asset_realised_pnl(uuid, uuid) FROM PUBLIC;

-- 5. Updated portfolio snapshot RPC using exact gross_amount / net_amount & cost basis
CREATE OR REPLACE FUNCTION public.refresh_portfolio_snapshot(
  p_snapshot_date date DEFAULT ((now() AT TIME ZONE 'Asia/Kolkata')::date)
)
RETURNS public.portfolio_snapshots
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_income numeric(16,2) := 0;
  v_adjustments numeric(16,2) := 0;
  v_buys numeric(16,2) := 0;
  v_sells numeric(16,2) := 0;
  v_cash numeric(16,2) := 0;
  v_total_invested numeric(16,2) := 0;
  v_investment_value numeric(16,2) := 0;
  v_net_worth numeric(16,2) := 0;
  v_asset record;
  v_tx record;
  v_qty numeric(24,8);
  v_cost_basis numeric(24,8);
  v_avg_cost numeric(24,8);
  v_tx_cost numeric(24,8);
  v_snapshot public.portfolio_snapshots;
  v_eps numeric(24,8) := 0.0000005;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT coalesce(sum(amount), 0) INTO v_income
  FROM public.income_entries
  WHERE user_id = v_uid;

  SELECT coalesce(sum(amount), 0) INTO v_adjustments
  FROM public.cash_adjustments
  WHERE user_id = v_uid;

  SELECT
    coalesce(sum(CASE
      WHEN tx_type = 'Buy' THEN coalesce(gross_amount, (quantity * executed_price) + coalesce(charges, 0))
      ELSE 0
    END), 0),
    coalesce(sum(CASE
      WHEN tx_type = 'Sell' THEN coalesce(net_amount, (quantity * executed_price) - coalesce(charges, 0))
      ELSE 0
    END), 0)
  INTO v_buys, v_sells
  FROM public.investment_transactions
  WHERE user_id = v_uid;

  v_cash := round((v_income + v_adjustments + v_sells - v_buys)::numeric, 2);

  FOR v_asset IN
    SELECT id, current_price FROM public.assets WHERE user_id = v_uid
  LOOP
    v_qty := 0;
    v_cost_basis := 0;
    v_avg_cost := 0;

    FOR v_tx IN
      SELECT tx_type, quantity, executed_price, gross_amount, charges
      FROM public.investment_transactions
      WHERE user_id = v_uid AND asset_id = v_asset.id
      ORDER BY coalesce(allotment_date, tx_date) ASC, created_at ASC, id ASC
    LOOP
      IF v_tx.tx_type = 'Buy' THEN
        v_tx_cost := coalesce(v_tx.gross_amount, (v_tx.quantity * v_tx.executed_price) + coalesce(v_tx.charges, 0));
        v_qty := v_qty + v_tx.quantity;
        v_cost_basis := v_cost_basis + v_tx_cost;
        IF v_qty > 0 THEN
          v_avg_cost := v_cost_basis / v_qty;
        END IF;
      ELSE
        v_cost_basis := greatest(0, v_cost_basis - (v_tx.quantity * v_avg_cost));
        v_qty := greatest(0, v_qty - v_tx.quantity);
        IF v_qty <= v_eps THEN
          v_qty := 0;
          v_cost_basis := 0;
          v_avg_cost := 0;
        ELSE
          v_avg_cost := v_cost_basis / v_qty;
        END IF;
      END IF;
    END LOOP;

    IF v_qty > 0 THEN
      v_total_invested := v_total_invested + round(v_cost_basis::numeric, 2);
      v_investment_value := v_investment_value + round((v_qty * v_asset.current_price)::numeric, 2);
    END IF;
  END LOOP;

  v_net_worth := round((v_cash + v_investment_value)::numeric, 2);

  INSERT INTO public.portfolio_snapshots (
    user_id, snapshot_date, cash_balance, investment_value, total_invested, net_worth
  ) VALUES (
    v_uid, p_snapshot_date, v_cash, v_investment_value, v_total_invested, v_net_worth
  )
  ON CONFLICT (user_id, snapshot_date) DO UPDATE SET
    cash_balance = EXCLUDED.cash_balance,
    investment_value = EXCLUDED.investment_value,
    total_invested = EXCLUDED.total_invested,
    net_worth = EXCLUDED.net_worth
  RETURNING * INTO v_snapshot;

  RETURN v_snapshot;
END;
$$;

-- 6. Mutual Fund Purchase RPC (supports preliminary estimate & actual allotted units)
CREATE OR REPLACE FUNCTION public.record_mf_purchase(
  p_asset_id uuid,
  p_purchase_date date,
  p_total_amount_debited numeric,
  p_applicable_nav numeric,
  p_charges numeric DEFAULT 0,
  p_actual_units numeric DEFAULT NULL,
  p_allotment_date date DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.investment_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_existing public.investment_transactions;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_charges numeric(16,4) := coalesce(p_charges, 0);
  v_amount_applied numeric(16,4);
  v_estimated_units numeric(18,6);
  v_final_units numeric(18,6);
  v_new_tx public.investment_transactions;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_total_amount_debited IS NULL OR p_total_amount_debited <= 0 THEN
    RAISE EXCEPTION 'Total amount debited must be greater than zero';
  END IF;

  IF p_applicable_nav IS NULL OR p_applicable_nav <= 0 THEN
    RAISE EXCEPTION 'Applicable purchase NAV must be greater than zero';
  END IF;

  IF v_charges < 0 OR v_charges >= p_total_amount_debited THEN
    RAISE EXCEPTION 'Charges must be non-negative and less than total amount debited';
  END IF;

  IF p_actual_units IS NOT NULL AND p_actual_units <= 0 THEN
    RAISE EXCEPTION 'Actual allotted units must be greater than zero';
  END IF;

  IF char_length(v_key) < 8 THEN
    RAISE EXCEPTION 'Idempotency key is required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_uid::text));

  SELECT * INTO v_existing
  FROM public.investment_transactions
  WHERE user_id = v_uid AND idempotency_key = v_key
  LIMIT 1;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.assets
    WHERE id = p_asset_id AND user_id = v_uid AND asset_type = 'Mutual Fund'
  ) THEN
    RAISE EXCEPTION 'Mutual fund scheme not found or access denied';
  END IF;

  v_amount_applied := p_total_amount_debited - v_charges;
  v_estimated_units := round((v_amount_applied / p_applicable_nav)::numeric, 6);
  v_final_units := coalesce(p_actual_units, v_estimated_units);

  INSERT INTO public.investment_transactions (
    user_id,
    asset_id,
    tx_date,
    allotment_date,
    tx_type,
    quantity,
    estimated_quantity,
    executed_price,
    gross_amount,
    charges,
    net_amount,
    is_confirmed,
    idempotency_key,
    note
  ) VALUES (
    v_uid,
    p_asset_id,
    p_purchase_date,
    p_allotment_date,
    'Buy',
    v_final_units,
    v_estimated_units,
    p_applicable_nav,
    p_total_amount_debited,
    v_charges,
    NULL,
    (p_actual_units IS NOT NULL),
    v_key,
    nullif(btrim(coalesce(p_note, '')), '')
  )
  RETURNING * INTO v_new_tx;

  PERFORM public.recompute_asset_realised_pnl(v_uid, p_asset_id);
  PERFORM public.refresh_portfolio_snapshot((now() AT TIME ZONE 'Asia/Kolkata')::date);

  SELECT * INTO v_new_tx FROM public.investment_transactions WHERE id = v_new_tx.id;
  RETURN v_new_tx;
END;
$$;

-- 7. Mutual Fund Redemption RPC (supports exit load, actual net proceeds & exact realised P&L)
CREATE OR REPLACE FUNCTION public.record_mf_redemption(
  p_asset_id uuid,
  p_redemption_date date,
  p_units_redeemed numeric,
  p_applicable_nav numeric,
  p_exit_load_charges numeric DEFAULT 0,
  p_actual_proceeds numeric DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.investment_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_existing public.investment_transactions;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_charges numeric(16,4) := coalesce(p_exit_load_charges, 0);
  v_est_proceeds numeric(16,4);
  v_final_proceeds numeric(16,4);
  v_new_tx public.investment_transactions;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_units_redeemed IS NULL OR p_units_redeemed <= 0 THEN
    RAISE EXCEPTION 'Units to redeem must be greater than zero';
  END IF;

  IF p_applicable_nav IS NULL OR p_applicable_nav <= 0 THEN
    RAISE EXCEPTION 'Applicable redemption NAV must be greater than zero';
  END IF;

  IF v_charges < 0 THEN
    RAISE EXCEPTION 'Exit load / charges cannot be negative';
  END IF;

  IF p_actual_proceeds IS NOT NULL AND p_actual_proceeds < 0 THEN
    RAISE EXCEPTION 'Actual redemption proceeds cannot be negative';
  END IF;

  IF char_length(v_key) < 8 THEN
    RAISE EXCEPTION 'Idempotency key is required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_uid::text));

  SELECT * INTO v_existing
  FROM public.investment_transactions
  WHERE user_id = v_uid AND idempotency_key = v_key
  LIMIT 1;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.assets
    WHERE id = p_asset_id AND user_id = v_uid AND asset_type = 'Mutual Fund'
  ) THEN
    RAISE EXCEPTION 'Mutual fund scheme not found or access denied';
  END IF;

  v_est_proceeds := round(((p_units_redeemed * p_applicable_nav) - v_charges)::numeric, 4);
  v_final_proceeds := coalesce(p_actual_proceeds, greatest(0, v_est_proceeds));

  INSERT INTO public.investment_transactions (
    user_id,
    asset_id,
    tx_date,
    allotment_date,
    tx_type,
    quantity,
    estimated_quantity,
    executed_price,
    gross_amount,
    charges,
    net_amount,
    is_confirmed,
    idempotency_key,
    note
  ) VALUES (
    v_uid,
    p_asset_id,
    p_redemption_date,
    p_redemption_date,
    'Sell',
    p_units_redeemed,
    NULL,
    p_applicable_nav,
    NULL,
    v_charges,
    v_final_proceeds,
    (p_actual_proceeds IS NOT NULL),
    v_key,
    nullif(btrim(coalesce(p_note, '')), '')
  )
  RETURNING * INTO v_new_tx;

  -- Validates units <= held and computes realised_pnl from pre-redemption weighted-avg cost
  PERFORM public.recompute_asset_realised_pnl(v_uid, p_asset_id);
  PERFORM public.refresh_portfolio_snapshot((now() AT TIME ZONE 'Asia/Kolkata')::date);

  SELECT * INTO v_new_tx FROM public.investment_transactions WHERE id = v_new_tx.id;
  RETURN v_new_tx;
END;
$$;

-- 8. Post-confirmation correction RPC for Mutual Fund transactions (CAS / AMC confirmation)
CREATE OR REPLACE FUNCTION public.confirm_mutual_fund_transaction(
  p_tx_id uuid,
  p_allotment_date date DEFAULT NULL,
  p_applicable_nav numeric DEFAULT NULL,
  p_actual_units numeric DEFAULT NULL,
  p_charges numeric DEFAULT NULL,
  p_actual_proceeds numeric DEFAULT NULL,
  p_note text DEFAULT NULL
)
RETURNS public.investment_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_tx public.investment_transactions;
  v_updated public.investment_transactions;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_uid::text));

  SELECT t.* INTO v_tx
  FROM public.investment_transactions t
  JOIN public.assets a ON a.id = t.asset_id
  WHERE t.id = p_tx_id
    AND t.user_id = v_uid
    AND a.asset_type = 'Mutual Fund'
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mutual fund transaction not found or access denied';
  END IF;

  IF p_applicable_nav IS NOT NULL AND p_applicable_nav <= 0 THEN
    RAISE EXCEPTION 'Applicable NAV must be greater than zero';
  END IF;

  IF p_actual_units IS NOT NULL AND p_actual_units <= 0 THEN
    RAISE EXCEPTION 'Actual units must be greater than zero';
  END IF;

  IF p_charges IS NOT NULL AND p_charges < 0 THEN
    RAISE EXCEPTION 'Charges cannot be negative';
  END IF;

  IF p_actual_proceeds IS NOT NULL AND p_actual_proceeds < 0 THEN
    RAISE EXCEPTION 'Actual proceeds cannot be negative';
  END IF;

  UPDATE public.investment_transactions
  SET
    allotment_date = coalesce(p_allotment_date, allotment_date),
    executed_price = coalesce(p_applicable_nav, executed_price),
    quantity = coalesce(p_actual_units, quantity),
    charges = coalesce(p_charges, charges),
    net_amount = CASE
      WHEN v_tx.tx_type = 'Sell' THEN coalesce(p_actual_proceeds, net_amount)
      ELSE NULL
    END,
    note = CASE
      WHEN p_note IS NOT NULL THEN nullif(btrim(p_note), '')
      ELSE note
    END,
    is_confirmed = true
  WHERE id = p_tx_id AND user_id = v_uid
  RETURNING * INTO v_updated;

  -- Recomputes all subsequent realised P&L and rolls back if any redemption would go negative
  PERFORM public.recompute_asset_realised_pnl(v_uid, v_tx.asset_id);
  PERFORM public.refresh_portfolio_snapshot((now() AT TIME ZONE 'Asia/Kolkata')::date);

  SELECT * INTO v_updated FROM public.investment_transactions WHERE id = p_tx_id;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.record_mf_purchase(uuid, date, numeric, numeric, numeric, numeric, date, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_mf_purchase(uuid, date, numeric, numeric, numeric, numeric, date, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.record_mf_redemption(uuid, date, numeric, numeric, numeric, numeric, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_mf_redemption(uuid, date, numeric, numeric, numeric, numeric, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_mutual_fund_transaction(uuid, date, numeric, numeric, numeric, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_mutual_fund_transaction(uuid, date, numeric, numeric, numeric, numeric, text) TO authenticated;
