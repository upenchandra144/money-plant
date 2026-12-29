import "server-only";

import Decimal from "decimal.js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { fetchYahooDailyClose } from "@/lib/market-data/yahoo-provider";
import { fetchMfApiLatestNav } from "@/lib/market-data/mfapi-provider";
import type { ValidatedMarketPrice } from "@/lib/market-data/validation";

type DB = SupabaseClient<Database>;

export interface RefreshUserSummary {
  userId: string;
  batchId: string | null;
  skippedDuplicate: boolean;
  totalAssets: number;
  fetchedCount: number;
  failedCount: number;
  unsupportedCount: number;
  message?: string;
}

const MAX_CONCURRENCY = 2;

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () =>
    worker()
  );
  await Promise.all(workers);
  return results;
}

/**
 * Generates pending price review proposals ONLY for assets with strictly positive
 * current holdings. Never auto-approves or modifies assets.current_price.
 */
export async function generatePriceReviewBatchForUser(options: {
  supabase: DB;
  userId: string;
  triggerType: "Manual" | "Scheduled";
  scheduledKey?: string | null;
}): Promise<RefreshUserSummary> {
  const { supabase, userId, triggerType, scheduledKey = null } = options;

  // Idempotency check for scheduled runs
  if (triggerType === "Scheduled" && scheduledKey) {
    const { data: existing } = await supabase
      .from("price_update_batches")
      .select("id, status, total_assets, fetched_count, failed_count")
      .eq("user_id", userId)
      .eq("trigger_type", "Scheduled")
      .eq("scheduled_key", scheduledKey)
      .maybeSingle();

    if (existing) {
      return {
        userId,
        batchId: existing.id,
        skippedDuplicate: true,
        totalAssets: existing.total_assets,
        fetchedCount: existing.fetched_count,
        failedCount: existing.failed_count,
        unsupportedCount: 0,
        message: "Scheduled batch already exists for this week.",
      };
    }
  }

  // Load user's assets & transactions to determine positive current holdings
  const [assetsRes, txRes] = await Promise.all([
    supabase
      .from("assets")
      .select(
        "id, symbol, market_symbol, name, asset_type, exchange, scheme_code, current_price, price_updated_at"
      )
      .eq("user_id", userId),
    supabase
      .from("investment_transactions")
      .select("asset_id, tx_type, quantity")
      .eq("user_id", userId),
  ]);

  if (assetsRes.error) throw new Error(assetsRes.error.message);
  if (txRes.error) throw new Error(txRes.error.message);

  const qtyByAsset = new Map<string, Decimal>();
  for (const tx of txRes.data ?? []) {
    const cur = qtyByAsset.get(tx.asset_id) ?? new Decimal(0);
    const q = new Decimal(tx.quantity);
    qtyByAsset.set(
      tx.asset_id,
      tx.tx_type === "Buy" ? cur.plus(q) : cur.minus(q)
    );
  }

  const heldAssets = (assetsRes.data ?? []).filter((a) => {
    const qty = qtyByAsset.get(a.id) ?? new Decimal(0);
    return qty.gt("0.0000005");
  });

  if (heldAssets.length === 0) {
    return {
      userId,
      batchId: null,
      skippedDuplicate: false,
      totalAssets: 0,
      fetchedCount: 0,
      failedCount: 0,
      unsupportedCount: 0,
      message: "No assets with positive holdings to refresh.",
    };
  }

  // Create batch record (database unique index prevents concurrent scheduled duplicates)
  const { data: batch, error: batchErr } = await supabase
    .from("price_update_batches")
    .insert({
      user_id: userId,
      source: "Yahoo Finance + MFapi.in",
      trigger_type: triggerType,
      status: "Running",
      scheduled_key: triggerType === "Scheduled" ? scheduledKey : null,
      total_assets: heldAssets.length,
    })
    .select("id")
    .single();

  if (batchErr) {
    if (
      triggerType === "Scheduled" &&
      batchErr.code === "23505"
    ) {
      return {
        userId,
        batchId: null,
        skippedDuplicate: true,
        totalAssets: heldAssets.length,
        fetchedCount: 0,
        failedCount: 0,
        unsupportedCount: 0,
        message: "Concurrent scheduled batch already created.",
      };
    }
    throw new Error(batchErr.message);
  }

  // Fetch quotes with conservative concurrency (max 2)
  const fetched = await mapWithConcurrency(
    heldAssets,
    MAX_CONCURRENCY,
    async (asset): Promise<{
      asset: (typeof heldAssets)[number];
      quote: ValidatedMarketPrice;
    }> => {
      const quote =
        asset.asset_type === "Mutual Fund"
          ? await fetchMfApiLatestNav(asset.scheme_code)
          : await fetchYahooDailyClose({
              symbol: asset.symbol,
              marketSymbol: asset.market_symbol,
              type: asset.asset_type,
              exchange: asset.exchange,
              schemeCode: asset.scheme_code,
            });
      return { asset, quote };
    }
  );

  let fetchedCount = 0;
  let failedCount = 0;
  let unsupportedCount = 0;

  const itemRows = fetched.map(({ asset, quote }) => {
    const isOk = quote.ok && quote.price !== null && quote.priceDate !== null;
    if (isOk) {
      fetchedCount++;
    } else if (quote.freshness === "Unsupported") {
      unsupportedCount++;
      failedCount++;
    } else {
      failedCount++;
    }

    return {
      batch_id: batch.id,
      user_id: userId,
      asset_id: asset.id,
      previous_price: asset.current_price,
      proposed_price: quote.price,
      previous_price_date: asset.price_updated_at,
      proposed_price_date: quote.priceDate,
      provider: quote.provider,
      provider_symbol: quote.providerSymbol,
      freshness_status: quote.freshness,
      status: isOk
        ? ("Pending" as const)
        : quote.freshness === "Unsupported"
        ? ("Unsupported" as const)
        : ("Failed" as const),
      error_message: quote.errorMessage,
      fetched_at: new Date().toISOString(),
    };
  });

  const { error: itemsErr } = await supabase
    .from("price_update_items")
    .insert(itemRows);

  if (itemsErr) {
    await supabase
      .from("price_update_batches")
      .update({
        status: "Failed",
        error_summary: itemsErr.message,
        completed_at: new Date().toISOString(),
      })
      .eq("id", batch.id);
    throw new Error(itemsErr.message);
  }

  const finalStatus =
    fetchedCount === 0
      ? "Failed"
      : failedCount > 0
      ? "Partial"
      : "Pending";

  await supabase
    .from("price_update_batches")
    .update({
      status: finalStatus,
      fetched_count: fetchedCount,
      failed_count: failedCount,
      error_summary:
        failedCount > 0
          ? `${failedCount} of ${heldAssets.length} assets could not be auto-fetched and need manual valuation.`
          : null,
      completed_at: fetchedCount === 0 ? new Date().toISOString() : null,
    })
    .eq("id", batch.id);

  return {
    userId,
    batchId: batch.id,
    skippedDuplicate: false,
    totalAssets: heldAssets.length,
    fetchedCount,
    failedCount,
    unsupportedCount,
  };
}
