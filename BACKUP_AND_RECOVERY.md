# Money Plant — Backup & Data Recovery

## Supabase Free Tier Limitations

- **Automatic daily backups and Point-in-Time Recovery (PITR) are NOT included** on the Supabase Free plan.
- Money Plant does **not** run automatic cloud backups on your behalf — take periodic manual backups using the scripts below and export CSV/Excel copies from the app.

## 1. Manual PostgreSQL Backup

Find your direct/pooler connection string in **Supabase Dashboard → Connect**, then run:

### Windows (PowerShell)
```powershell
$env:SUPABASE_DB_URL = "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
.\scripts\backup-db.ps1
```

### macOS / Linux
```bash
export SUPABASE_DB_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
chmod +x scripts/backup-db.sh
./scripts/backup-db.sh
```

Backups are saved to `backups/money_plant_YYYYMMDD_HHMMSS.dump` (git-ignored). Store an encrypted copy off-site (e.g., encrypted drive or private vault). Never commit backup files.

## 2. Application CSV / Excel Exports

- **Family Expenses**: `/expenses/reports` → **Export CSV** or **Export Excel (`.xlsx`)**.
- **Portfolio Transactions**: `/wealth/investments` → **Export CSV** (includes exact `NUMERIC` units, NAVs, charges, gross debited, net proceeds, realised P&L, and confirmation status).

## 3. Restore Procedure (Non-Production First)

> Always test restores against a fresh local or staging database first. Never run destructive restore commands blindly against production.

```bash
# Example restore into a fresh empty PostgreSQL database
pg_restore --clean --if-exists --no-owner --no-privileges \
  --dbname="postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  backups/money_plant_YYYYMMDD_HHMMSS.dump
```

## 4. Schema Migration Recovery

All schema changes are version-controlled under `supabase/migrations/`:
- Never edit or delete an already-applied migration.
- Always create a new forward-only migration file to fix or evolve the schema.
- Rebuilding schema from scratch on a clean project: `npx supabase db push`.
