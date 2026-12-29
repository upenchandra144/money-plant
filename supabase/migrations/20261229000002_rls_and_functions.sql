-- ============================================================================
-- Money Plant — Migration 002: Row Level Security, Triggers & Atomic RPCs
-- Non-recursive SECURITY DEFINER helpers with locked search_path.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. AUTO-PROFILE TRIGGER ON SIGNUP
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_display_name text;
BEGIN
  v_display_name := coalesce(
    nullif(btrim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(NEW.email, 'Member'), '@', 1)
  );

  INSERT INTO public.profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    left(v_display_name, 80),
    nullif(NEW.raw_user_meta_data ->> 'avatar_url', '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. NON-RECURSIVE HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_family_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT family_id
  FROM public.family_members
  WHERE user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_family_admin(p_family_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = p_family_id
      AND user_id = auth.uid()
      AND role = 'Admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_member_of_family(p_user_id uuid, p_family_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE user_id = p_user_id
      AND family_id = p_family_id
  );
$$;

REVOKE ALL ON FUNCTION public.get_my_family_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_family_id() TO authenticated;
REVOKE ALL ON FUNCTION public.is_family_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_family_admin(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.is_member_of_family(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_member_of_family(uuid, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. ENABLE RLS ON EVERY APPLICATION TABLE
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_snapshots ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. RLS POLICIES: IDENTITY & FAMILY
-- ----------------------------------------------------------------------------

-- profiles: read self or members in same family; insert/update self only
CREATE POLICY "profiles_select_self_or_family"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR (
      public.get_my_family_id() IS NOT NULL
      AND public.is_member_of_family(id, public.get_my_family_id())
    )
  );

CREATE POLICY "profiles_insert_self"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_self"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- families: read own family; update only by family Admin; creation via RPC
CREATE POLICY "families_select_member"
  ON public.families FOR SELECT
  TO authenticated
  USING (id = public.get_my_family_id());

CREATE POLICY "families_update_admin"
  ON public.families FOR UPDATE
  TO authenticated
  USING (public.is_family_admin(id))
  WITH CHECK (public.is_family_admin(id));

-- family_members: read roster of own family; only Admin can update roles/remove
-- (self-role-change prevention enforced here: user_id <> auth.uid() for role edits)
CREATE POLICY "family_members_select_roster"
  ON public.family_members FOR SELECT
  TO authenticated
  USING (family_id = public.get_my_family_id());

CREATE POLICY "family_members_update_admin"
  ON public.family_members FOR UPDATE
  TO authenticated
  USING (
    public.is_family_admin(family_id)
    AND user_id <> auth.uid()
  )
  WITH CHECK (
    public.is_family_admin(family_id)
    AND user_id <> auth.uid()
  );

CREATE POLICY "family_members_delete_admin"
  ON public.family_members FOR DELETE
  TO authenticated
  USING (
    public.is_family_admin(family_id)
    AND user_id <> auth.uid()
  );

-- family_invites: strictly Admin-only (raw tokens never stored)
CREATE POLICY "family_invites_select_admin"
  ON public.family_invites FOR SELECT
  TO authenticated
  USING (public.is_family_admin(family_id));

CREATE POLICY "family_invites_update_admin"
  ON public.family_invites FOR UPDATE
  TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

CREATE POLICY "family_invites_delete_admin"
  ON public.family_invites FOR DELETE
  TO authenticated
  USING (public.is_family_admin(family_id));

-- ----------------------------------------------------------------------------
-- 5. RLS POLICIES: EXPENSE TRACKER (Family-wide visibility)
-- ----------------------------------------------------------------------------

CREATE POLICY "expense_items_select_family"
  ON public.expense_items FOR SELECT
  TO authenticated
  USING (family_id = public.get_my_family_id());

CREATE POLICY "expense_items_insert_family"
  ON public.expense_items FOR INSERT
  TO authenticated
  WITH CHECK (
    family_id = public.get_my_family_id()
    AND created_by = auth.uid()
  );

CREATE POLICY "expense_items_update_admin"
  ON public.expense_items FOR UPDATE
  TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

CREATE POLICY "expense_items_delete_admin"
  ON public.expense_items FOR DELETE
  TO authenticated
  USING (public.is_family_admin(family_id));

-- expenses: ALL family members read ALL expenses (Personal & Family / Shared).
-- Members insert with created_by = auth.uid() and paid_by in same family.
-- Members edit/delete own created expenses; Admins edit/delete all family expenses.
CREATE POLICY "expenses_select_family"
  ON public.expenses FOR SELECT
  TO authenticated
  USING (family_id = public.get_my_family_id());

CREATE POLICY "expenses_insert_family"
  ON public.expenses FOR INSERT
  TO authenticated
  WITH CHECK (
    family_id = public.get_my_family_id()
    AND created_by = auth.uid()
    AND public.is_member_of_family(paid_by, family_id)
  );

CREATE POLICY "expenses_update_owner_or_admin"
  ON public.expenses FOR UPDATE
  TO authenticated
  USING (
    family_id = public.get_my_family_id()
    AND (
      created_by = auth.uid()
      OR public.is_family_admin(family_id)
    )
  )
  WITH CHECK (
    family_id = public.get_my_family_id()
    AND public.is_member_of_family(paid_by, family_id)
    AND (
      created_by = auth.uid()
      OR public.is_family_admin(family_id)
    )
  );

CREATE POLICY "expenses_delete_owner_or_admin"
  ON public.expenses FOR DELETE
  TO authenticated
  USING (
    family_id = public.get_my_family_id()
    AND (
      created_by = auth.uid()
      OR public.is_family_admin(family_id)
    )
  );

-- ----------------------------------------------------------------------------
-- 6. RLS POLICIES: WEALTH & PORTFOLIO (Strictly individual owner-only)
-- ----------------------------------------------------------------------------

-- income_entries
CREATE POLICY "income_entries_select_own"
  ON public.income_entries FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "income_entries_insert_own"
  ON public.income_entries FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "income_entries_update_own"
  ON public.income_entries FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "income_entries_delete_own"
  ON public.income_entries FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- cash_adjustments
CREATE POLICY "cash_adjustments_select_own"
  ON public.cash_adjustments FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "cash_adjustments_insert_own"
  ON public.cash_adjustments FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "cash_adjustments_update_own"
  ON public.cash_adjustments FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "cash_adjustments_delete_own"
  ON public.cash_adjustments FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- assets
CREATE POLICY "assets_select_own"
  ON public.assets FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "assets_insert_own"
  ON public.assets FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "assets_update_own"
  ON public.assets FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "assets_delete_own"
  ON public.assets FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- investment_transactions (immutable history; writes via atomic RPC)
CREATE POLICY "inv_tx_select_own"
  ON public.investment_transactions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- price_history (writes via RPC or owner insert)
CREATE POLICY "price_history_select_own"
  ON public.price_history FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "price_history_insert_own"
  ON public.price_history FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.assets a
      WHERE a.id = asset_id AND a.user_id = auth.uid()
    )
  );

-- portfolio_snapshots
CREATE POLICY "portfolio_snapshots_select_own"
  ON public.portfolio_snapshots FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 7. PRIVILEGED RPCs: FAMILY ONBOARDING & INVITATIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_family_workspace(p_name text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_trimmed text := btrim(coalesce(p_name, ''));
  v_family_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF char_length(v_trimmed) < 2 OR char_length(v_trimmed) > 80 THEN
    RAISE EXCEPTION 'Family workspace name must be between 2 and 80 characters';
  END IF;

  IF EXISTS (SELECT 1 FROM public.family_members WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'This account already belongs to a family workspace';
  END IF;

  -- Ensure profile exists even for users created before trigger
  INSERT INTO public.profiles (id, display_name)
  SELECT u.id, left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), split_part(u.email, '@', 1)), 80)
  FROM auth.users u
  WHERE u.id = v_uid
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.families (name, currency, timezone, created_by)
  VALUES (v_trimmed, 'INR', 'Asia/Kolkata', v_uid)
  RETURNING id INTO v_family_id;

  INSERT INTO public.family_members (family_id, user_id, role)
  VALUES (v_family_id, v_uid, 'Admin');

  RETURN v_family_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_family_invite(
  p_role text DEFAULT 'Member',
  p_invited_email text DEFAULT NULL,
  p_expires_in_days integer DEFAULT 7
)
RETURNS TABLE (
  invite_id uuid,
  raw_token text,
  expires_at timestamptz,
  role text,
  invited_email text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_family_id uuid;
  v_raw_token text;
  v_token_hash text;
  v_email text;
  v_expires timestamptz;
  v_invite_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_family_id := public.get_my_family_id();
  IF v_family_id IS NULL OR NOT public.is_family_admin(v_family_id) THEN
    RAISE EXCEPTION 'Only family admins can create invitations';
  END IF;

  IF p_role NOT IN ('Admin', 'Member') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;

  IF p_expires_in_days < 1 OR p_expires_in_days > 30 THEN
    RAISE EXCEPTION 'Invitation expiry must be between 1 and 30 days';
  END IF;

  v_email := nullif(lower(btrim(coalesce(p_invited_email, ''))), '');
  v_raw_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(digest(v_raw_token, 'sha256'), 'hex');
  v_expires := now() + make_interval(days => p_expires_in_days);

  INSERT INTO public.family_invites (
    family_id, token_hash, role, invited_email, created_by, expires_at
  ) VALUES (
    v_family_id, v_token_hash, p_role, v_email, v_uid, v_expires
  )
  RETURNING id INTO v_invite_id;

  RETURN QUERY SELECT v_invite_id, v_raw_token, v_expires, p_role, v_email;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_invite_preview(p_token text)
RETURNS TABLE (
  valid boolean,
  reason text,
  family_name text,
  role text,
  email_restricted boolean,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_hash text;
  v_inv record;
  v_fam_name text;
BEGIN
  IF p_token IS NULL OR char_length(btrim(p_token)) < 16 THEN
    RETURN QUERY SELECT false, 'Invalid invitation link.', NULL::text, NULL::text, false, NULL::timestamptz;
    RETURN;
  END IF;

  v_hash := encode(digest(btrim(p_token), 'sha256'), 'hex');

  SELECT * INTO v_inv
  FROM public.family_invites
  WHERE token_hash = v_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Invitation not found.', NULL::text, NULL::text, false, NULL::timestamptz;
    RETURN;
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT false, 'This invitation has been revoked.', NULL::text, NULL::text, false, v_inv.expires_at;
    RETURN;
  END IF;

  IF v_inv.used_at IS NOT NULL THEN
    RETURN QUERY SELECT false, 'This invitation has already been used.', NULL::text, NULL::text, false, v_inv.expires_at;
    RETURN;
  END IF;

  IF v_inv.expires_at <= now() THEN
    RETURN QUERY SELECT false, 'This invitation has expired.', NULL::text, NULL::text, false, v_inv.expires_at;
    RETURN;
  END IF;

  SELECT name INTO v_fam_name FROM public.families WHERE id = v_inv.family_id;

  RETURN QUERY SELECT
    true,
    NULL::text,
    v_fam_name,
    v_inv.role,
    (v_inv.invited_email IS NOT NULL),
    v_inv.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_family_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user_email text;
  v_hash text;
  v_inv record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to accept this invitation';
  END IF;

  IF EXISTS (SELECT 1 FROM public.family_members WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'Your account already belongs to a family workspace';
  END IF;

  v_hash := encode(digest(btrim(coalesce(p_token, '')), 'sha256'), 'hex');

  SELECT * INTO v_inv
  FROM public.family_invites
  WHERE token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid invitation token';
  END IF;

  IF v_inv.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation has been revoked';
  END IF;

  IF v_inv.used_at IS NOT NULL THEN
    RAISE EXCEPTION 'This invitation has already been used';
  END IF;

  IF v_inv.expires_at <= now() THEN
    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  SELECT lower(btrim(email)) INTO v_user_email
  FROM auth.users
  WHERE id = v_uid;

  IF v_inv.invited_email IS NOT NULL AND v_user_email <> lower(btrim(v_inv.invited_email)) THEN
    RAISE EXCEPTION 'This invitation is restricted to a different email address';
  END IF;

  INSERT INTO public.profiles (id, display_name)
  SELECT u.id, left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), split_part(u.email, '@', 1)), 80)
  FROM auth.users u
  WHERE u.id = v_uid
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.family_members (family_id, user_id, role)
  VALUES (v_inv.family_id, v_uid, v_inv.role);

  UPDATE public.family_invites
  SET used_at = now(), used_by = v_uid
  WHERE id = v_inv.id;

  RETURN v_inv.family_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. PRIVILEGED RPCs: ATOMIC PORTFOLIO, CASH & SNAPSHOT CALCULATIONS
-- ----------------------------------------------------------------------------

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
  v_qty numeric(18,6);
  v_avg_cost numeric(20,8);
  v_snapshot public.portfolio_snapshots;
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
    coalesce(sum(CASE WHEN tx_type = 'Buy' THEN quantity * executed_price ELSE 0 END), 0),
    coalesce(sum(CASE WHEN tx_type = 'Sell' THEN quantity * executed_price ELSE 0 END), 0)
  INTO v_buys, v_sells
  FROM public.investment_transactions
  WHERE user_id = v_uid;

  v_cash := round((v_income + v_adjustments + v_sells - v_buys)::numeric, 2);

  FOR v_asset IN
    SELECT id, current_price FROM public.assets WHERE user_id = v_uid
  LOOP
    v_qty := 0;
    v_avg_cost := 0;

    FOR v_tx IN
      SELECT tx_type, quantity, executed_price
      FROM public.investment_transactions
      WHERE user_id = v_uid AND asset_id = v_asset.id
      ORDER BY tx_date ASC, created_at ASC, id ASC
    LOOP
      IF v_tx.tx_type = 'Buy' THEN
        v_avg_cost := ((v_qty * v_avg_cost) + (v_tx.quantity * v_tx.executed_price)) / (v_qty + v_tx.quantity);
        v_qty := v_qty + v_tx.quantity;
      ELSE
        v_qty := greatest(0, v_qty - v_tx.quantity);
        IF v_qty <= 0.0000005 THEN
          v_qty := 0;
          v_avg_cost := 0;
        END IF;
      END IF;
    END LOOP;

    IF v_qty > 0 THEN
      v_total_invested := v_total_invested + round((v_qty * v_avg_cost)::numeric, 2);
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

CREATE OR REPLACE FUNCTION public.record_investment_transaction(
  p_asset_id uuid,
  p_tx_date date,
  p_tx_type text,
  p_quantity numeric,
  p_executed_price numeric,
  p_idempotency_key text,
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
  v_tx record;
  v_qty numeric(18,6) := 0;
  v_avg_cost numeric(20,8) := 0;
  v_realised_pnl numeric(16,2) := NULL;
  v_new_tx public.investment_transactions;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_tx_type NOT IN ('Buy', 'Sell') THEN
    RAISE EXCEPTION 'Invalid transaction type';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than zero';
  END IF;

  IF p_executed_price IS NULL OR p_executed_price <= 0 THEN
    RAISE EXCEPTION 'Executed price must be greater than zero';
  END IF;

  IF char_length(v_key) < 8 THEN
    RAISE EXCEPTION 'Idempotency key is required';
  END IF;

  -- Serialize concurrent writes for this user
  PERFORM pg_advisory_xact_lock(hashtext(v_uid::text));

  -- Return existing transaction on duplicate submission
  SELECT * INTO v_existing
  FROM public.investment_transactions
  WHERE user_id = v_uid AND idempotency_key = v_key
  LIMIT 1;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  -- Verify asset ownership
  IF NOT EXISTS (
    SELECT 1 FROM public.assets WHERE id = p_asset_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Asset not found or access denied';
  END IF;

  -- Calculate moving weighted-average cost across existing history
  FOR v_tx IN
    SELECT tx_type, quantity, executed_price
    FROM public.investment_transactions
    WHERE user_id = v_uid AND asset_id = p_asset_id
    ORDER BY tx_date ASC, created_at ASC, id ASC
  LOOP
    IF v_tx.tx_type = 'Buy' THEN
      v_avg_cost := ((v_qty * v_avg_cost) + (v_tx.quantity * v_tx.executed_price)) / (v_qty + v_tx.quantity);
      v_qty := v_qty + v_tx.quantity;
    ELSE
      v_qty := greatest(0, v_qty - v_tx.quantity);
      IF v_qty <= 0.0000005 THEN
        v_qty := 0;
        v_avg_cost := 0;
      END IF;
    END IF;
  END LOOP;

  IF p_tx_type = 'Sell' THEN
    IF p_quantity > v_qty + 0.0000005 THEN
      RAISE EXCEPTION 'Cannot sell % units. Currently held: % units.', p_quantity, round(v_qty, 4);
    END IF;
    v_realised_pnl := round(((p_executed_price - v_avg_cost) * p_quantity)::numeric, 2);
  END IF;

  INSERT INTO public.investment_transactions (
    user_id, asset_id, tx_date, tx_type, quantity, executed_price, realised_pnl, idempotency_key, note
  ) VALUES (
    v_uid, p_asset_id, p_tx_date, p_tx_type, p_quantity, p_executed_price, v_realised_pnl, v_key, nullif(btrim(coalesce(p_note, '')), '')
  )
  RETURNING * INTO v_new_tx;

  -- Refresh snapshot for today (Asia/Kolkata)
  PERFORM public.refresh_portfolio_snapshot((now() AT TIME ZONE 'Asia/Kolkata')::date);

  RETURN v_new_tx;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_asset_manual_price(
  p_asset_id uuid,
  p_price numeric,
  p_valuation_date date,
  p_note text DEFAULT NULL
)
RETURNS public.price_history
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_history public.price_history;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_price IS NULL OR p_price <= 0 THEN
    RAISE EXCEPTION 'Price must be greater than zero';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.assets WHERE id = p_asset_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Asset not found or access denied';
  END IF;

  INSERT INTO public.price_history (
    user_id, asset_id, price, valuation_date, source, note
  ) VALUES (
    v_uid, p_asset_id, p_price, p_valuation_date, 'Manual', nullif(btrim(coalesce(p_note, '')), '')
  )
  RETURNING * INTO v_history;

  UPDATE public.assets
  SET
    current_price = p_price,
    price_updated_at = p_valuation_date
  WHERE id = p_asset_id AND user_id = v_uid;

  PERFORM public.refresh_portfolio_snapshot(p_valuation_date);

  RETURN v_history;
END;
$$;

-- Restrict RPC execute grants
REVOKE ALL ON FUNCTION public.create_family_workspace(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_family_workspace(text) TO authenticated;

REVOKE ALL ON FUNCTION public.create_family_invite(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_family_invite(text, text, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.get_invite_preview(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_invite_preview(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.accept_family_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_family_invite(text) TO authenticated;

REVOKE ALL ON FUNCTION public.refresh_portfolio_snapshot(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_portfolio_snapshot(date) TO authenticated;

REVOKE ALL ON FUNCTION public.record_investment_transaction(uuid, date, text, numeric, numeric, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_investment_transaction(uuid, date, text, numeric, numeric, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_asset_manual_price(uuid, numeric, date, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_asset_manual_price(uuid, numeric, date, text) TO authenticated;
