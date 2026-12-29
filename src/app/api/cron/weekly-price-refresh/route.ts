import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generatePriceReviewBatchForUser } from "@/lib/market-data/refresh-service";
import {
  getScheduledSundayKeyIST,
  verifyCronSecret,
} from "@/lib/market-data/validation";

/**
 * GET /api/cron/weekly-price-refresh
 * Scheduled weekly via vercel.json (`30 10 * * 0` UTC = Sunday 4:00 PM IST).
 * Protected by constant-time Authorization: Bearer <CRON_SECRET>.
 * Uses server-only SUPABASE_SECRET_KEY admin client to create pending proposals
 * ONLY — never auto-approves prices and never overwrites historical trades.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!verifyCronSecret(authHeader, cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const rawKey = request.nextUrl.searchParams.get("scheduledKey")?.trim();
    const scheduledKey =
      rawKey && /^\d{4}-\d{2}-\d{2}$/.test(rawKey)
        ? rawKey
        : getScheduledSundayKeyIST();

    // Find all distinct users who currently have at least one investment transaction
    const { data: txOwners, error: ownersErr } = await admin
      .from("investment_transactions")
      .select("user_id");

    if (ownersErr) {
      throw new Error(ownersErr.message);
    }

    const userIds = Array.from(new Set((txOwners ?? []).map((r) => r.user_id)));

    const results = [];
    for (const userId of userIds) {
      try {
        const summary = await generatePriceReviewBatchForUser({
          supabase: admin,
          userId,
          triggerType: "Scheduled",
          scheduledKey,
        });
        results.push(summary);
      } catch (userErr) {
        console.error(
          `Scheduled refresh failed for user ${userId.slice(0, 8)}:`,
          userErr instanceof Error ? userErr.message : "unknown error"
        );
        results.push({
          userId: userId.slice(0, 8),
          batchId: null,
          skippedDuplicate: false,
          totalAssets: 0,
          fetchedCount: 0,
          failedCount: 1,
          unsupportedCount: 0,
          error:
            userErr instanceof Error ? userErr.message : "Refresh error",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      scheduledKey,
      processedUsers: userIds.length,
      batchesCreated: results.filter((r) => r.batchId && !r.skippedDuplicate)
        .length,
      duplicatesSkipped: results.filter((r) => r.skippedDuplicate).length,
      results,
    });
  } catch (err) {
    console.error(
      "Weekly cron price refresh error:",
      err instanceof Error ? err.message : "unknown"
    );
    return NextResponse.json(
      { error: "Scheduled price refresh failed." },
      { status: 500 }
    );
  }
}
