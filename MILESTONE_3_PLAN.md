# Money Plant — Milestone 3 Plan

## Audit Summary

- **Framework**: Next.js 16.5.3 (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`, `src/proxy.ts`).
- **Migrations present locally**:
  - `20261229000001_initial_schema.sql` (12 core tables, PostgreSQL `NUMERIC`)
  - `20261229000002_rls_and_functions.sql` (RLS, non-recursive helpers, onboarding/invite/portfolio RPCs)
  - `20261229000003_mutual_fund_accounting.sql` (`NUMERIC(18,6)` NAVs/units, `plan_option`, required `scheme_code`, atomic MF RPCs)
- **Next.js 16 runtime rule**: With `cacheComponents: true`, route handlers default to the Node.js runtime; exporting `export const runtime = "nodejs"` is disallowed by Next.js 16. All market-data modules use `import "server-only"` and never run in client bundles.
- **Git**: Local repo initialized on `d:\money-plant`; no remote configured yet (`git remote -v` empty).

## Scope

1. **Market Data Providers** (server-only):
   - Stocks & ETFs (NSE `.NS`, BSE `.BO`, optional `market_symbol` override) via `yahoo-finance2` historical daily `chart()` (14-day window, completed daily candle, positive INR close, timeout, retry/backoff, TTL cache).
   - Mutual Funds via `https://api.mfapi.in/mf/{scheme_code}/latest` (exact `scheme_code` match, decimal NAV preserved, actual publication date, honest third-party attribution).
2. **Migration 004** (`20261229000004_price_reviews_and_market_data.sql`):
   - `assets.market_symbol` override.
   - `price_update_batches` and `price_update_items` with owner-only RLS, `NUMERIC(18,6)` prices, and idempotent unique `(user_id, scheduled_key)`.
   - Atomic `approve_price_update_item` and `skip_price_update_item` RPCs (never modifies historical Buy/Sell transactions, never auto-approves).
3. **Manual & Scheduled Endpoints**:
   - `POST /api/prices/refresh`: authenticated user-scoped manual refresh.
   - `GET /api/cron/weekly-price-refresh`: `CRON_SECRET` constant-time verified weekly cron (`30 10 * * 0` UTC = Sunday 4:00 PM IST) using server-only `SUPABASE_SECRET_KEY`.
4. **Price Review UI & Portfolio Export**:
   - Real pending approvals, Approve / Edit / Record Sale / Skip, failed/unsupported manual fallback, previous completed batches, and portfolio CSV export.
5. **Progressive Web App**:
   - `manifest.ts`, custom PNG icons (`192`, `512`, `maskable`, `apple-touch-icon`), `/offline` fallback page, strict service worker (caches ONLY static icons + offline page, never API/Supabase responses).
6. **Production Readiness & Backup**:
   - `vercel.json`, `engines.node: "24.x"`, updated `.env.example` & `.gitignore`, `scripts/backup-db.ps1` / `.sh`, `MARKET_DATA.md`, `DEPLOYMENT.md`, `BACKUP_AND_RECOVERY.md`, unit tests (`tests/market-data.test.ts`), and full verification.
