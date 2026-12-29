# Money Plant — Deployment Guide (Vercel + Supabase)

## Prerequisites

- Node.js **24.x** (set in `package.json` `engines.node`)
- GitHub repository (`money-plant`)
- Supabase project (`money-plant`)
- Vercel account (connected to GitHub)

## 1. Environment Variables

Configure these in **Vercel Project Settings → Environment Variables**:

| Variable | Visibility | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project base URL (e.g., `https://<ref>.supabase.co`, **no** `/rest/v1` suffix) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Supabase publishable key (`sb_publishable_...`) |
| `NEXT_PUBLIC_DEFAULT_CURRENCY` | Public | `INR` |
| `NEXT_PUBLIC_DEFAULT_TIMEZONE` | Public | `Asia/Kolkata` |
| `SUPABASE_SECRET_KEY` | **Server-Only** | Supabase secret key for `/api/cron/weekly-price-refresh` only (never `NEXT_PUBLIC_`) |
| `CRON_SECRET` | **Server-Only** | High-entropy random secret (`>= 16` chars, e.g., `openssl rand -hex 32`) protecting the weekly cron endpoint |

## 2. Apply Supabase Migrations (Forward-Only)

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Verify all 4 migrations ran in order:
1. `20261229000001_initial_schema.sql`
2. `20261229000002_rls_and_functions.sql`
3. `20261229000003_mutual_fund_accounting.sql`
4. `20261229000004_price_reviews_and_market_data.sql`

## 3. Configure Supabase Auth URLs

In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `https://<your-vercel-domain>`
- **Redirect URLs**:
  - `https://<your-vercel-domain>/auth/callback`
  - `https://<your-vercel-domain>/reset-password`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/reset-password`

## 4. Push to GitHub

```bash
git remote add origin https://github.com/<your-username>/money-plant.git
git status
git add .
git commit -m "Complete Money Plant Milestone 3"
git push -u origin main
```

*(Confirm `.env.local` and `backups/` are NOT staged before committing.)*

## 5. Deploy on Vercel

1. Import the `money-plant` GitHub repo in Vercel.
2. Confirm Framework Preset is **Next.js** and Node.js Version is **24.x**.
3. Add all environment variables listed above.
4. Deploy. Vercel reads `vercel.json` and registers the single weekly cron (`30 10 * * 0` UTC = Sunday 4:00 PM IST).
5. On Vercel Hobby, cron jobs run within the scheduled hour and send `Authorization: Bearer <CRON_SECRET>` automatically.
