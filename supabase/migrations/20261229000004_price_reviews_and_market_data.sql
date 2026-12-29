-- ============================================================================
-- Money Plant — Migration 004: Automated Price Review & Market Data Tracking
-- Forward-only migration. Adds optional explicit Yahoo Finance market_symbol
-- on assets, plus price_update_batches, price_update_items, owner-only RLS,
-- and atomic approval/skip RPCs. Never modifies historical buy/sell trades.
-- ============================================================================

-- 1. Optional explicit Yahoo Finance symbol override (e.g., RELIANCE.NS, 500325.BO)
ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS market_symbol text
    CHECK (market_symbol IS NULL OR char_length(btrim(market_symbol)) BETWEEN 1 AND 40);

-- 2. Price Update Batches
CREATE TABLE IF NOT EXISTS public.price_update_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'Yahoo Finance + MFapi.in'
    CHECK (char_length(btrim(source)) BETWEEN 1 AND 80),
  trigger_type text NOT NULL CHECK (trigger_type IN ('Scheduled', 'Manual')),
  status text NOT NULL DEFAULT 'Running'
    CHECK (status IN ('Running', 'Pending', 'Completed', 'Partial', 'Failed')),
  scheduled_key text,
  total_assets integer NOT NULL DEFAULT 0 CHECK (total_assets >= 0),
  fetched_count integer NOT NULL DEFAULT 0 CHECK (fetched_count >= 0),
  failed_count integer NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  error_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_price_batches_user_created
  ON public.price_update_batches(user_id, created_at DESC);

-- Prevent duplicate scheduled batches for the same user & Sunday scheduled key
CREATE UNIQUE INDEX IF NOT EXISTS idx_price_batches_user_scheduled_key
  ON public.price_update_batches(user_id, scheduled_key)
  WHERE trigger_type = 'Scheduled' AND scheduled_key IS NOT NULL;

-- 3. Price Update Items (one proposal per asset per batch)
CREATE TABLE IF NOT EXISTS public.price_update_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.price_update_batches(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  previous_price numeric(18,6) NOT NULL DEFAULT 0 CHECK (previous_price >= 0),
  proposed_price numeric(18,6) CHECK (proposed_price IS NULL OR proposed_price > 0),
  previous_price_date date,
  proposed_price_date date,
  provider text NOT NULL CHECK (provider IN ('Yahoo Finance', 'MFapi.in', 'Manual', 'Unsupported')),
  provider_symbol text,
  freshness_status text NOT NULL DEFAULT 'Fresh'
    CHECK (freshness_status IN ('Fresh', 'Stale', 'Unsupported', 'Failed')),
  status text NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'Approved', 'Edited', 'Skipped', 'Failed', 'Unsupported')),
  error_message text,
  approved_price numeric(18,6) CHECK (approved_price IS NULL OR approved_price > 0),
  approved_at timestamptz,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (batch_id, asset_id)
);

CREATE INDEX IF NOT EXISTS idx_price_items_user_status
  ON public.price_update_items(user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_items_batch_id
  ON public.price_update_items(batch_id);

-- 4. Enable RLS & Explicit Owner-Only Policies
ALTER TABLE public.price_update_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_update_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "price_batches_select_own"
  ON public.price_update_batches FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "price_batches_insert_own"
  ON public.price_update_batches FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "price_batches_update_own"
  ON public.price_update_batches FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "price_batches_delete_own"
  ON public.price_update_batches FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "price_items_select_own"
  ON public.price_update_items FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "price_items_insert_own"
  ON public.price_update_items FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.assets a
      WHERE a.id = asset_id AND a.user_id = auth.uid()
    )
  );

CREATE POLICY "price_items_update_own"
  ON public.price_update_items FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "price_items_delete_own"
  ON public.price_update_items FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- 5. Internal helper to finalize batch status once no Pending items remain
CREATE OR REPLACE FUNCTION public.finalize_price_batch_if_done(p_batch_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pending_count integer;
  v_failed_count integer;
BEGIN
  SELECT count(*) INTO v_pending_count
  FROM public.price_update_items
  WHERE batch_id = p_batch_id AND status = 'Pending';

  IF v_pending_count = 0 THEN
    SELECT count(*) INTO v_failed_count
    FROM public.price_update_items
    WHERE batch_id = p_batch_id AND status IN ('Failed', 'Unsupported');

    UPDATE public.price_update_batches
    SET
      status = CASE WHEN v_failed_count > 0 THEN 'Partial' ELSE 'Completed' END,
      completed_at = coalesce(completed_at, now())
    WHERE id = p_batch_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_price_batch_if_done(uuid) FROM PUBLIC;

-- 6. Atomic Approval RPC (Approve or Edit & Approve)
-- Verifies proposal ownership, asset ownership, Pending status, updates
-- asset current_price, appends price_history, refreshes portfolio snapshot,
-- and marks proposal Approved/Edited. Never alters Buy/Sell transactions.
CREATE OR REPLACE FUNCTION public.approve_price_update_item(
  p_item_id uuid,
  p_override_price numeric DEFAULT NULL
)
RETURNS public.price_update_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_item public.price_update_items;
  v_final_price numeric(18,6);
  v_val_date date;
  v_source text;
  v_new_status text;
  v_updated public.price_update_items;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext(v_uid::text));

  SELECT * INTO v_item
  FROM public.price_update_items
  WHERE id = p_item_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Price proposal not found or access denied';
  END IF;

  IF v_item.status <> 'Pending' THEN
    RAISE EXCEPTION 'Only pending proposals can be approved (current status: %)', v_item.status;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.assets
    WHERE id = v_item.asset_id AND user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Asset not found or access denied';
  END IF;

  IF p_override_price IS NOT NULL THEN
    IF p_override_price <= 0 THEN
      RAISE EXCEPTION 'Approved price must be greater than zero';
    END IF;
    v_final_price := p_override_price;
    v_new_status := 'Edited';
    v_source := 'Manual (Edited)';
  ELSE
    IF v_item.proposed_price IS NULL OR v_item.proposed_price <= 0 THEN
      RAISE EXCEPTION 'Proposal does not contain a valid proposed price';
    END IF;
    v_final_price := v_item.proposed_price;
    v_new_status := 'Approved';
    v_source := v_item.provider;
  END IF;

  v_val_date := coalesce(v_item.proposed_price_date, (now() AT TIME ZONE 'Asia/Kolkata')::date);

  UPDATE public.assets
  SET
    current_price = v_final_price,
    price_updated_at = v_val_date
  WHERE id = v_item.asset_id AND user_id = v_uid;

  INSERT INTO public.price_history (
    user_id, asset_id, price, valuation_date, source, note
  ) VALUES (
    v_uid,
    v_item.asset_id,
    v_final_price,
    v_val_date,
    v_source,
    CASE
      WHEN v_new_status = 'Edited' THEN 'Edited and approved from weekly price review'
      ELSE 'Approved from price review (' || v_item.provider || ')'
    END
  );

  UPDATE public.price_update_items
  SET
    status = v_new_status,
    approved_price = v_final_price,
    approved_at = now()
  WHERE id = p_item_id AND user_id = v_uid
  RETURNING * INTO v_updated;

  PERFORM public.refresh_portfolio_snapshot(v_val_date);
  PERFORM public.finalize_price_batch_if_done(v_item.batch_id);

  RETURN v_updated;
END;
$$;

-- 7. Skip Proposal RPC (leaves asset current_price & price_history untouched)
CREATE OR REPLACE FUNCTION public.skip_price_update_item(p_item_id uuid)
RETURNS public.price_update_items
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_item public.price_update_items;
  v_updated public.price_update_items;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_item
  FROM public.price_update_items
  WHERE id = p_item_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Price proposal not found or access denied';
  END IF;

  IF v_item.status <> 'Pending' THEN
    RAISE EXCEPTION 'Only pending proposals can be skipped (current status: %)', v_item.status;
  END IF;

  UPDATE public.price_update_items
  SET status = 'Skipped'
  WHERE id = p_item_id AND user_id = v_uid
  RETURNING * INTO v_updated;

  PERFORM public.finalize_price_batch_if_done(v_item.batch_id);

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_price_update_item(uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_price_update_item(uuid, numeric) TO authenticated;

REVOKE ALL ON FUNCTION public.skip_price_update_item(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.skip_price_update_item(uuid) TO authenticated;
