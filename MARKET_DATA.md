# Money Plant — Market Data Integrations & Limitations

## Providers

| Asset Class | Provider | Mechanism | Suffix / Identifier |
| --- | --- | --- | --- |
| NSE Stocks | Yahoo Finance (`yahoo-finance2` v4) | Daily historical `chart()` (18-day lookback) | `market_symbol` override or `<SYMBOL>.NS` |
| BSE Stocks | Yahoo Finance (`yahoo-finance2` v4) | Daily historical `chart()` (18-day lookback) | `market_symbol` override or `<SYMBOL>.BO` |
| ETFs | Yahoo Finance (`yahoo-finance2` v4) | Daily historical `chart()` (18-day lookback) | `market_symbol` override, `.NS`, or `.BO` (if BSE) |
| Indian Mutual Funds | MFapi.in (`https://api.mfapi.in`) | `GET /mf/{scheme_code}/latest` | Exact AMFI `scheme_code` |

## Important Limitations

1. **Yahoo Finance (`yahoo-finance2`)** is an unofficial community library scraping public endpoints. Availability, latency, rate limits, and schema stability are not guaranteed.
2. **MFapi.in** is a third-party NAV aggregator — **not** a direct official AMFI API.
3. Neither provider supplies broker-confirmed or guaranteed real-time quotes. Money Plant targets the **latest completed daily closing price / published NAV**, never arbitrary intraday ticks.
4. All prices fetched automatically become **Pending** proposals in `price_update_items`. Approved `assets.current_price` values only change after explicit user **Approve** or **Edit & Approve**.
5. Historical `investment_transactions` (purchase NAV, redemption NAV, units, charges, realised P&L) are **never** overwritten by market data updates.

## Validation & Resilience

- **INR currency check**: Non-INR candles are rejected as `Unsupported`.
- **Exact scheme match**: Returned `meta.scheme_code` must exactly match stored `assets.scheme_code`.
- **Positive values**: Zero, negative, `NaN`, or malformed closes/NAVs are rejected.
- **Freshness**: Prices older than 7 calendar days are flagged `Stale` (never labeled as today's price) and routed to manual valuation.
- **Timeouts & Retries**: 10-second timeout, up to 2 retries with backoff, conservative concurrency (`2`), and 15-minute in-memory TTL cache per symbol/scheme.
- **Zero holdings skipped**: Assets with `0` held units are excluded from provider calls.

## Weekly Schedule & Local Testing

- **Vercel Cron** (`vercel.json`): `30 10 * * 0` (10:30 UTC = Sunday 4:00 PM IST).
- Vercel Hobby tier may execute the cron job later within the scheduled hour.
- Endpoint: `GET /api/cron/weekly-price-refresh` (protected by constant-time `Authorization: Bearer <CRON_SECRET>`).
- Idempotency: unique index on `(user_id, scheduled_key)` prevents duplicate scheduled batches for the same Sunday.
- Local testing procedure (never runs automatically in `next dev`):
  ```bash
  curl -H "Authorization: Bearer YOUR_LOCAL_CRON_SECRET" \
    "http://localhost:3000/api/cron/weekly-price-refresh"
  ```
