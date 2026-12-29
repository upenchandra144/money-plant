import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generatePriceReviewBatchForUser } from "@/lib/market-data/refresh-service";

/**
 * POST /api/prices/refresh
 * Manual refresh triggered by an authenticated user.
 * Uses the user-scoped cookie Supabase client so RLS enforces ownership.
 * Runs on Node.js runtime by default (Next.js 16 cacheComponents compatible).
 */
export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const summary = await generatePriceReviewBatchForUser({
      supabase,
      userId: user.id,
      triggerType: "Manual",
    });

    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    console.error("Manual price refresh failed:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to refresh market prices right now.",
      },
      { status: 500 }
    );
  }
}
