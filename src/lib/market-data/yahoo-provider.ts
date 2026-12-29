import "server-only";

import YahooFinance from "yahoo-finance2";
import {
  formatISTDate,
  resolveYahooSymbol,
  selectLatestCompletedDailyCandle,
  type AssetForSymbolResolution,
  type ValidatedMarketPrice,
} from "@/lib/market-data/validation";

const yahooFinance = new YahooFinance({
  suppressNotices: ["yahooSurvey", "ripHistorical"],
});

const CACHE_TTL_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 2;

const cache = new Map<
  string,
  { expiresAt: number; result: ValidatedMarketPrice }
>();

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Provider request timed out")), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fetchYahooDailyClose(
  asset: AssetForSymbolResolution
): Promise<ValidatedMarketPrice> {
  const symbol = resolveYahooSymbol(asset);
  if (!symbol) {
    return {
      ok: false,
      provider: "Unsupported",
      providerSymbol: null,
      price: null,
      priceDate: null,
      freshness: "Unsupported",
      errorMessage:
        "No valid Yahoo Finance symbol configured. Add an explicit market symbol (e.g., RELIANCE.NS or 500325.BO) or update price manually.",
    };
  }

  const now = Date.now();
  const cached = cache.get(symbol);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  const todayIST = formatISTDate(new Date(now));
  const period1 = new Date(now - 18 * 86_400_000);
  const period2 = new Date(now + 86_400_000);

  let lastError: string | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const chart = await withTimeout(
        yahooFinance.chart(symbol, {
          period1,
          period2,
          interval: "1d",
        }),
        REQUEST_TIMEOUT_MS
      );

      const result = selectLatestCompletedDailyCandle({
        symbol,
        currency: chart?.meta?.currency ?? null,
        quotes: (chart?.quotes ?? []).map((q) => ({
          date: q.date,
          close: q.close,
        })),
        todayIST,
        maxAgeDays: 7,
      });

      if (result.ok || result.freshness === "Stale" || result.freshness === "Unsupported") {
        cache.set(symbol, { expiresAt: now + CACHE_TTL_MS, result });
      }
      return result;
    } catch (err) {
      lastError =
        err instanceof Error ? err.message : "Yahoo Finance request failed.";
      if (attempt < MAX_RETRIES) {
        await sleep(350 * (attempt + 1));
      }
    }
  }

  return {
    ok: false,
    provider: "Yahoo Finance",
    providerSymbol: symbol,
    price: null,
    priceDate: null,
    freshness: "Failed",
    errorMessage: `Yahoo Finance lookup failed for ${symbol}: ${lastError ?? "Unknown error"}`,
  };
}
