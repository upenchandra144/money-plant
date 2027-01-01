-- ============================================================================
-- Money Plant — Migration 005: Optional Expense Categories
-- Forward-only, idempotent, non-destructive migration.
-- Adds family-scoped expense_categories with case-insensitive deduplication
-- and optional category / category_id columns on public.expenses.
-- Uses the existing helper functions from Migration 002:
--   - public.get_my_family_id()
--   - public.is_family_admin(uuid)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  normalized_name text GENERATED ALWAYS AS (
    lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))
  ) STORED,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_family_id
  ON public.expense_categories(family_id);

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category text CHECK (category IS NULL OR char_length(btrim(category)) BETWEEN 1 AND 60);

CREATE INDEX IF NOT EXISTS idx_expenses_category
  ON public.expenses(family_id, category);

-- Row Level Security (strictly family-scoped, matching Migration 002 conventions)
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "expense_categories_select_family" ON public.expense_categories;
CREATE POLICY "expense_categories_select_family"
  ON public.expense_categories
  FOR SELECT
  TO authenticated
  USING (family_id = public.get_my_family_id());

DROP POLICY IF EXISTS "expense_categories_insert_family" ON public.expense_categories;
CREATE POLICY "expense_categories_insert_family"
  ON public.expense_categories
  FOR INSERT
  TO authenticated
  WITH CHECK (
    family_id = public.get_my_family_id()
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS "expense_categories_delete_admin_or_creator" ON public.expense_categories;
CREATE POLICY "expense_categories_delete_admin_or_creator"
  ON public.expense_categories
  FOR DELETE
  TO authenticated
  USING (
    family_id = public.get_my_family_id()
    AND (
      created_by = auth.uid()
      OR public.is_family_admin(family_id)
    )
  );
