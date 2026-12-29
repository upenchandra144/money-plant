import { timingSafeEqual } from "node:crypto";
import Decimal from "decimal.js";

export interface MarketCandle {
  date: Date | string;
  close: number | null | undefined;
}

export interface AssetForSymbolResolution {
  symbol: string;
  marketSymbol?: string | null;
  type: "NSE Stock" | "BSE Stock" | "ETF" | "Mutual Fund";
  exchange?: string | null;
  schemeCode?: string | null;
}

export interface ValidatedMarketPrice {
  ok: boolean;
  provider: "Yahoo Finance" | "MFapi.in" | "Unsupported";
  providerSymbol: string | null;
  price: string | null; // exact decimal string
  priceDate: string | null; // YYYY-MM-DD (actual market/NAV session date)
  freshness: "Fresh" | "Stale" | "Unsupported" | "Failed";
  errorMessage: string | null;
}

const IST_DATE_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatISTDate(date: Date): string {
  return IST_DATE_FMT.format(date);
}

/**
 * Returns the Sunday YYYY-MM-DD key in Asia/Kolkata for the current (or given) date.
 * Used for idempotent weekly scheduled batch creation.
 */
export function getScheduledSundayKeyIST(date: Date = new Date()): string {
  const istStr = formatISTDate(date);
  const [y, m, d] = istStr.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay(); // 0 = Sunday
  utcDate.setUTCDate(utcDate.getUTCDate() - dayOfWeek);
  return utcDate.toISOString().slice(0, 10);
}

function diffDays(laterYYYYMMDD: string, earlierYYYYMMDD: string): number {
  const a = Date.parse(`${laterYYYYMMDD}T00:00:00Z`);
  const b = Date.parse(`${earlierYYYYMMDD}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 9999;
  return Math.floor((a - b) / 86_400_000);
}

/**
 * Resolves an explicit Yahoo Finance ticker symbol for NSE/BSE stocks & ETFs.
 * Never silently substitutes another ticker.
 */
export function resolveYahooSymbol(
  asset: AssetForSymbolResolution
): string | null {
  if (asset.type === "Mutual Fund") return null;

  const override = asset.marketSymbol?.trim().toUpperCase();
  if (override) return override;

  const clean = asset.symbol.trim().toUpperCase();
  if (!clean) return null;

  // Already has an exchange suffix
  if (clean.endsWith(".NS") || clean.endsWith(".BO")) {
    return clean;
  }

  if (asset.type === "BSE Stock") {
    return `${clean}.BO`;
  }

  if (asset.type === "ETF") {
    const ex = (asset.exchange ?? "").toUpperCase();
    if (ex.includes("BSE")) return `${clean}.BO`;
    return `${clean}.NS`;
  }

  // Default for NSE Stock
  return `${clean}.NS`;
}

/**
 * Selects the latest valid completed daily candle from Yahoo Finance chart data.
 * Rejects non-INR currencies, zero/negative/NaN closes, invalid dates, and marks
 * prices older than maxAgeDays as Stale (never labeling old prices as today's price).
 */
export function selectLatestCompletedDailyCandle(options: {
  symbol: string;
  currency?: string | null;
  quotes: MarketCandle[];
  todayIST: string;
  maxAgeDays?: number;
  now?: Date;
}): ValidatedMarketPrice {
  const { symbol, currency, quotes, todayIST, maxAgeDays = 7 } = options;

  if (!currency || currency.trim().toUpperCase() !== "INR") {
    return {
      ok: false,
      provider: "Yahoo Finance",
      providerSymbol: symbol,
      price: null,
      priceDate: null,
      freshness: "Unsupported",
      errorMessage: `Unexpected currency "${currency ?? "missing"}" — expected INR.`,
    };
  }

  if (!Array.isArray(quotes) || quotes.length === 0) {
    return {
      ok: false,
      provider: "Yahoo Finance",
      providerSymbol: symbol,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: "No daily historical candles returned for this symbol.",
    };
  }

  // Filter valid completed candles (strictly positive close, valid date <= todayIST)
  const valid = quotes
    .map((q) => {
      const dt = q.date instanceof Date ? q.date : new Date(q.date);
      if (Number.isNaN(dt.getTime())) return null;
      if (typeof q.close !== "number" || !Number.isFinite(q.close) || q.close <= 0) {
        return null;
      }
      const dateStr = formatISTDate(dt);
      return { dateStr, close: q.close, ms: dt.getTime() };
    })
    .filter((c): c is { dateStr: string; close: number; ms: number } => c !== null)
    .filter((c) => c.dateStr <= todayIST)
    .sort((a, b) => b.dateStr.localeCompare(a.dateStr) || b.ms - a.ms);

  if (valid.length === 0) {
    return {
      ok: false,
      provider: "Yahoo Finance",
      providerSymbol: symbol,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: "No valid positive INR closing price found in recent sessions.",
    };
  }

  const latest = valid[0];
  const ageDays = diffDays(todayIST, latest.dateStr);
  const priceDec = new Decimal(latest.close).toDecimalPlaces(4);

  if (ageDays > maxAgeDays) {
    return {
      ok: false,
      provider: "Yahoo Finance",
      providerSymbol: symbol,
      price: priceDec.toString(),
      priceDate: latest.dateStr,
      freshness: "Stale",
      errorMessage: `Latest close is from ${latest.dateStr} (${ageDays} days old) — please verify and update manually.`,
    };
  }

  return {
    ok: true,
    provider: "Yahoo Finance",
    providerSymbol: symbol,
    price: priceDec.toString(),
    priceDate: latest.dateStr,
    freshness: "Fresh",
    errorMessage: null,
  };
}

/**
 * Parses and validates MFapi.in GET /mf/{scheme_code}/latest payload.
 * Preserves exact decimal NAV precision and checks exact scheme_code match.
 */
export function parseMfApiLatestResponse(options: {
  payload: unknown;
  expectedSchemeCode: string;
  todayIST: string;
  maxAgeDays?: number;
}): ValidatedMarketPrice {
  const { payload, expectedSchemeCode, todayIST, maxAgeDays = 7 } = options;
  const expected = expectedSchemeCode.trim();

  if (!payload || typeof payload !== "object") {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: "Malformed response from MFapi.in.",
    };
  }

  const obj = payload as {
    status?: string;
    meta?: { scheme_code?: number | string; scheme_name?: string };
    data?: { date?: string; nav?: string }[];
  };

  if (obj.status !== "SUCCESS") {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Unsupported",
      errorMessage: `Scheme code ${expected} was not found or returned status "${obj.status ?? "unknown"}".`,
    };
  }

  const returnedCode = String(obj.meta?.scheme_code ?? "").trim();
  if (!returnedCode || returnedCode !== expected) {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: `Returned scheme_code "${returnedCode || "missing"}" does not match stored "${expected}".`,
    };
  }

  const latest = Array.isArray(obj.data) ? obj.data[0] : undefined;
  if (!latest || !latest.nav || !latest.date) {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: "Missing NAV or publication date in MFapi.in response.",
    };
  }

  // Parse DD-MM-YYYY -> YYYY-MM-DD
  const dm = latest.date.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!dm) {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: `Invalid NAV publication date format "${latest.date}".`,
    };
  }
  const isoDate = `${dm[3]}-${dm[2]}-${dm[1]}`;
  const check = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== isoDate) {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: `Invalid calendar NAV date "${latest.date}".`,
    };
  }

  let navDec: Decimal;
  try {
    navDec = new Decimal(latest.nav.trim());
  } catch {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: `Invalid numeric NAV "${latest.nav}".`,
    };
  }

  if (navDec.lte(0)) {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: null,
      priceDate: null,
      freshness: "Failed",
      errorMessage: "NAV must be strictly greater than zero.",
    };
  }

  const ageDays = diffDays(todayIST, isoDate);
  if (ageDays > maxAgeDays) {
    return {
      ok: false,
      provider: "MFapi.in",
      providerSymbol: expected,
      price: navDec.toDecimalPlaces(6).toString(),
      priceDate: isoDate,
      freshness: "Stale",
      errorMessage: `Latest NAV is from ${isoDate} (${ageDays} days old) — please verify and update manually.`,
    };
  }

  return {
    ok: true,
    provider: "MFapi.in",
    providerSymbol: expected,
    price: navDec.toDecimalPlaces(6).toString(),
    priceDate: isoDate,
    freshness: "Fresh",
    errorMessage: null,
  };
}

/**
 * Constant-time Authorization Bearer token verification for cron endpoint.
 */
export function verifyCronSecret(
  authHeader: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  if (!authHeader || !expectedSecret || expectedSecret.trim().length < 16) {
    return false;
  }
  const expectedHeader = `Bearer ${expectedSecret.trim()}`;
  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expectedHeader, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
