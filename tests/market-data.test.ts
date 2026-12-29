import test from "node:test";
import assert from "node:assert/strict";
import {
  getScheduledSundayKeyIST,
  parseMfApiLatestResponse,
  resolveYahooSymbol,
  selectLatestCompletedDailyCandle,
  verifyCronSecret,
} from "../src/lib/market-data/validation.ts";

test("resolves NSE stock, BSE stock, ETF, and explicit market_symbol override", () => {
  assert.equal(
    resolveYahooSymbol({ symbol: "HDFCBANK", type: "NSE Stock" }),
    "HDFCBANK.NS"
  );
  assert.equal(
    resolveYahooSymbol({ symbol: "500325", type: "BSE Stock" }),
    "500325.BO"
  );
  assert.equal(
    resolveYahooSymbol({ symbol: "NIFTYBEES", type: "ETF", exchange: "NSE" }),
    "NIFTYBEES.NS"
  );
  assert.equal(
    resolveYahooSymbol({
      symbol: "CUSTOM",
      marketSymbol: "RELIANCE.BO",
      type: "NSE Stock",
    }),
    "RELIANCE.BO"
  );
  assert.equal(
    resolveYahooSymbol({ symbol: "PPFAS", type: "Mutual Fund" }),
    null
  );
});

test("selects latest valid completed daily candle over holidays/weekends", () => {
  const res = selectLatestCompletedDailyCandle({
    symbol: "TCS.NS",
    currency: "INR",
    todayIST: "2026-12-29", // Tuesday
    quotes: [
      { date: "2026-12-24T03:45:00Z", close: 4120.5 },
      { date: "2026-12-26T03:45:00Z", close: null }, // holiday/empty candle
      { date: "2026-12-28T03:45:00Z", close: 4185.25 },
      { date: "2026-12-30T03:45:00Z", close: 9999 }, // future ignored
    ],
  });

  assert.equal(res.ok, true);
  assert.equal(res.provider, "Yahoo Finance");
  assert.equal(res.price, "4185.25");
  assert.equal(res.priceDate, "2026-12-28");
  assert.equal(res.freshness, "Fresh");
});

test("rejects non-INR currency, missing candles, invalid closes, and stale prices", () => {
  const badCurrency = selectLatestCompletedDailyCandle({
    symbol: "AAPL",
    currency: "USD",
    todayIST: "2026-12-29",
    quotes: [{ date: "2026-12-28T00:00:00Z", close: 240 }],
  });
  assert.equal(badCurrency.ok, false);
  assert.equal(badCurrency.freshness, "Unsupported");

  const emptyQuotes = selectLatestCompletedDailyCandle({
    symbol: "UNKNOWN.NS",
    currency: "INR",
    todayIST: "2026-12-29",
    quotes: [],
  });
  assert.equal(emptyQuotes.ok, false);
  assert.equal(emptyQuotes.freshness, "Failed");

  const invalidPrice = selectLatestCompletedDailyCandle({
    symbol: "BAD.NS",
    currency: "INR",
    todayIST: "2026-12-29",
    quotes: [{ date: "2026-12-28T00:00:00Z", close: -12 }],
  });
  assert.equal(invalidPrice.ok, false);

  const stalePrice = selectLatestCompletedDailyCandle({
    symbol: "OLD.NS",
    currency: "INR",
    todayIST: "2026-12-29",
    quotes: [{ date: "2026-12-10T00:00:00Z", close: 500 }],
    maxAgeDays: 7,
  });
  assert.equal(stalePrice.ok, false);
  assert.equal(stalePrice.freshness, "Stale");
  assert.equal(stalePrice.priceDate, "2026-12-10");
});

test("parses valid MFapi.in payload with exact scheme code and decimal NAV", () => {
  const res = parseMfApiLatestResponse({
    expectedSchemeCode: "125497",
    todayIST: "2026-12-29",
    payload: {
      meta: {
        scheme_code: 125497,
        scheme_name: "SBI Small Cap Fund - Direct Plan - Growth",
      },
      data: [{ date: "26-12-2026", nav: "184.3725" }],
      status: "SUCCESS",
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.provider, "MFapi.in");
  assert.equal(res.providerSymbol, "125497");
  assert.equal(res.price, "184.3725");
  assert.equal(res.priceDate, "2026-12-26");
  assert.equal(res.freshness, "Fresh");
});

test("rejects mismatched MFapi scheme code, missing date, stale NAV, and non-SUCCESS status", () => {
  const mismatch = parseMfApiLatestResponse({
    expectedSchemeCode: "125497",
    todayIST: "2026-12-29",
    payload: {
      meta: { scheme_code: 999999 },
      data: [{ date: "26-12-2026", nav: "50.12" }],
      status: "SUCCESS",
    },
  });
  assert.equal(mismatch.ok, false);

  const missingDate = parseMfApiLatestResponse({
    expectedSchemeCode: "125497",
    todayIST: "2026-12-29",
    payload: {
      meta: { scheme_code: 125497 },
      data: [{ date: "", nav: "50.12" }],
      status: "SUCCESS",
    },
  });
  assert.equal(missingDate.ok, false);

  const missingScheme = parseMfApiLatestResponse({
    expectedSchemeCode: "000001",
    todayIST: "2026-12-29",
    payload: { status: "ERROR", data: [] },
  });
  assert.equal(missingScheme.ok, false);
  assert.equal(missingScheme.freshness, "Unsupported");

  const staleNav = parseMfApiLatestResponse({
    expectedSchemeCode: "125497",
    todayIST: "2026-12-29",
    payload: {
      meta: { scheme_code: 125497 },
      data: [{ date: "01-12-2026", nav: "180.00" }],
      status: "SUCCESS",
    },
  });
  assert.equal(staleNav.ok, false);
  assert.equal(staleNav.freshness, "Stale");
});

test("constant-time cron secret verification and Sunday IST scheduled key", () => {
  const secret = "a1b2c3d4e5f6g7h8i9j0";
  assert.equal(verifyCronSecret(`Bearer ${secret}`, secret), true);
  assert.equal(verifyCronSecret("Bearer wrong-secret-12345", secret), false);
  assert.equal(verifyCronSecret(null, secret), false);
  assert.equal(verifyCronSecret("Bearer short", "short"), false);

  // Tuesday 2026-12-29 IST -> preceding Sunday 2026-12-27
  assert.equal(
    getScheduledSundayKeyIST(new Date("2026-12-29T10:00:00Z")),
    "2026-12-27"
  );
  // Sunday 2026-12-27 10:30 UTC (4:00 PM IST) -> 2026-12-27
  assert.equal(
    getScheduledSundayKeyIST(new Date("2026-12-27T10:30:00Z")),
    "2026-12-27"
  );
});
