import "server-only";

import {
  formatISTDate,
  parseMfApiLatestResponse,
  type ValidatedMarketPrice,
} from "@/lib/market-data/validation";

const MFAPI_BASE_URL = "https://api.mfapi.in";
const CACHE_TTL_MS = 15 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 2;

const cache = new Map<
  string,
  { expiresAt: number; result: ValidatedMarketPrice }
>();

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fetchMfApiLatestNav(
  schemeCode: string | null | undefined
): Promise<ValidatedMarketPrice> {
  const cleanCode = schemeCode?.trim();
  if (!cleanCode) {
    return {
      ok: false,
      provider: "Unsupported",
      providerSymbol: null,
      price: null,
      priceDate: null,
      freshness: "Unsupported",
      errorMessage:
        "Missing scheme code. Add the exact AMFI scheme code for this mutual fund or update NAV manually.",
    };
  }

  const now = Date.now();
  const cached = cache.get(cleanCode);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }

  const todayIST = formatISTDate(new Date(now));
  const url = `${MFAPI_BASE_URL}/mf/${encodeURIComponent(cleanCode)}/latest`;

  let lastError: string | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timer);

      if (!response.ok) {
        lastError = `MFapi.in returned HTTP ${response.status}`;
        if (response.status === 404) {
          return {
            ok: false,
            provider: "MFapi.in",
            providerSymbol: cleanCode,
            price: null,
            priceDate: null,
            freshness: "Unsupported",
            errorMessage: `Scheme code ${cleanCode} was not found on MFapi.in.`,
          };
        }
        throw new Error(lastError);
      }

      const payload: unknown = await response.json();
      const result = parseMfApiLatestResponse({
        payload,
        expectedSchemeCode: cleanCode,
        todayIST,
        maxAgeDays: 7,
      });

      if (result.ok || result.freshness === "Stale" || result.freshness === "Unsupported") {
        cache.set(cleanCode, { expiresAt: now + CACHE_TTL_MS, result });
      }
      return result;
    } catch (err) {
      clearTimeout(timer);
      lastError =
        err instanceof Error
          ? err.name === "AbortError"
            ? "MFapi.in request timed out."
            : err.message
          : "MFapi.in request failed.";
      if (attempt < MAX_RETRIES) {
        await sleep(350 * (attempt + 1));
      }
    }
  }

  return {
    ok: false,
    provider: "MFapi.in",
    providerSymbol: cleanCode,
    price: null,
    priceDate: null,
    freshness: "Failed",
    errorMessage: `MFapi.in lookup failed for scheme ${cleanCode}: ${lastError ?? "Unknown error"}`,
  };
}
