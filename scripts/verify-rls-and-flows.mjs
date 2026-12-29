/**
 * Money Plant — Milestone 2 RLS & End-to-End Flow Verification Script
 *
 * Requires migrations 001 & 002 to be applied and a running Supabase instance
 * where email confirmation is disabled (e.g., local `supabase start`) OR
 * pre-confirmed test accounts.
 *
 * Usage:
 *   node scripts/verify-rls-and-flows.mjs
 *
 * Reads ONLY NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * from .env.local (never requires service-role keys).
 */

import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found");
  }
  const vars = {};
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) vars[m[1]] = m[2].trim();
  }
  return vars;
}

const env = loadEnvLocal();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error("Missing Supabase URL or publishable key");
}

function makeClient() {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function run() {
  const stamp = Date.now();
  const emailA = `mp-test-a-${stamp}@example.com`;
  const emailB = `mp-test-b-${stamp}@example.com`;
  const pass = `StrongPass!${stamp}`;

  const clientA = makeClient();
  const clientB = makeClient();

  console.log("1. Checking migrations exist by querying profiles (unauth denied)...");
  const { error: schemaCheck } = await clientA.from("profiles").select("id").limit(1);
  if (schemaCheck && schemaCheck.message.includes("Could not find the table")) {
    throw new Error(
      "Database migrations have not been applied to this Supabase project yet. Push supabase/migrations/*.sql first."
    );
  }

  console.log("2. Signing up User A...");
  const { data: signA, error: errA } = await clientA.auth.signUp({
    email: emailA,
    password: pass,
    options: { data: { display_name: "Test User A" } },
  });
  if (errA || !signA.session) {
    throw new Error(
      `User A signup did not return a session (${errA?.message ?? "email confirmation likely enabled"}). Run this against local Supabase with confirm disabled.`
    );
  }

  console.log("3. User A creates family workspace...");
  const { data: famId, error: famErr } = await clientA.rpc(
    "create_family_workspace",
    { p_name: `Verify Family ${stamp}` }
  );
  assert.ifError(famErr);
  assert.ok(famId, "Family ID returned");

  console.log("4. User A adds shared expense item, expense, income, cash adj, asset, Buy, partial Sell, manual price...");
  const { data: itemA, error: itemErr } = await clientA
    .from("expense_items")
    .insert({ family_id: famId, name: "Verify Milk", created_by: signA.user.id })
    .select()
    .single();
  assert.ifError(itemErr);

  const { error: expAErr } = await clientA.from("expenses").insert({
    family_id: famId,
    expense_date: "2026-12-29",
    item_id: itemA.id,
    item_name: itemA.name,
    amount: 250,
    paid_by: signA.user.id,
    expense_type: "Personal",
    created_by: signA.user.id,
  });
  assert.ifError(expAErr);

  assert.ifError(
    (
      await clientA.from("income_entries").insert({
        user_id: signA.user.id,
        income_date: "2026-12-01",
        amount: 100000,
        source: "Salary",
      })
    ).error
  );

  assert.ifError(
    (
      await clientA.from("cash_adjustments").insert({
        user_id: signA.user.id,
        adjustment_date: "2026-12-01",
        kind: "Opening Balance",
        amount: 50000,
      })
    ).error
  );

  const { data: assetA, error: assetErr } = await clientA
    .from("assets")
    .insert({
      user_id: signA.user.id,
      symbol: "TESTEQ",
      name: "Test Equity",
      asset_type: "NSE Stock",
      current_price: 100,
    })
    .select()
    .single();
  assert.ifError(assetErr);

  assert.ifError(
    (
      await clientA.rpc("record_investment_transaction", {
        p_asset_id: assetA.id,
        p_tx_date: "2026-12-10",
        p_tx_type: "Buy",
        p_quantity: 10,
        p_executed_price: 100,
        p_idempotency_key: `buy-${stamp}-1`,
      })
    ).error
  );

  // Oversell must fail
  const { error: oversellErr } = await clientA.rpc(
    "record_investment_transaction",
    {
      p_asset_id: assetA.id,
      p_tx_date: "2026-12-11",
      p_tx_type: "Sell",
      p_quantity: 99,
      p_executed_price: 120,
      p_idempotency_key: `sell-over-${stamp}`,
    }
  );
  assert.ok(oversellErr, "Oversell must be rejected");

  // Partial sell: avg cost = 100, sell 4 @ 150 => realised_pnl = 200
  const { data: sellTx, error: sellErr } = await clientA.rpc(
    "record_investment_transaction",
    {
      p_asset_id: assetA.id,
      p_tx_date: "2026-12-12",
      p_tx_type: "Sell",
      p_quantity: 4,
      p_executed_price: 150,
      p_idempotency_key: `sell-ok-${stamp}`,
    }
  );
  assert.ifError(sellErr);
  assert.equal(Number(sellTx.realised_pnl), 200, "Realised P&L should be 200");

  // Manual price update
  const { data: phRow, error: phErr } = await clientA.rpc(
    "update_asset_manual_price",
    {
      p_asset_id: assetA.id,
      p_price: 180,
      p_valuation_date: "2026-12-29",
      p_note: "Manual check",
    }
  );
  assert.ifError(phErr);
  assert.equal(phRow.source, "Manual");

  console.log("5. User A creates single-use invite; User B joins...");
  const { data: invRows, error: invErr } = await clientA.rpc(
    "create_family_invite",
    { p_role: "Member", p_invited_email: emailB, p_expires_in_days: 7 }
  );
  assert.ifError(invErr);
  const rawToken = invRows[0].raw_token;

  const { data: signB, error: errB } = await clientB.auth.signUp({
    email: emailB,
    password: pass,
    options: { data: { display_name: "Test User B" } },
  });
  assert.ifError(errB);

  const { error: acceptErr } = await clientB.rpc("accept_family_invite", {
    p_token: rawToken,
  });
  assert.ifError(acceptErr);

  // Re-using single-use token must fail
  const { error: reuseErr } = await clientB.rpc("accept_family_invite", {
    p_token: rawToken,
  });
  assert.ok(reuseErr, "Reusing single-use invite must fail");

  console.log("6. Verifying shared family expenses & strict portfolio privacy...");
  const { data: bExpenses } = await clientB.from("expenses").select("*");
  assert.equal(bExpenses.length, 1, "User B must see User A's Personal expense in same family");

  const { data: bItems } = await clientB.from("expense_items").select("*");
  assert.equal(bItems.length, 1, "User B must see shared item suggestions");

  const { data: bIncome } = await clientB.from("income_entries").select("*");
  assert.equal(bIncome.length, 0, "User B must NOT see User A's income");

  const { data: bAssets } = await clientB.from("assets").select("*");
  assert.equal(bAssets.length, 0, "User B must NOT see User A's assets");

  const { data: bTx } = await clientB.from("investment_transactions").select("*");
  assert.equal(bTx.length, 0, "User B must NOT see User A's investment transactions");

  const { data: bSnaps } = await clientB.from("portfolio_snapshots").select("*");
  assert.equal(bSnaps.length, 0, "User B must NOT see User A's snapshots");

  console.log("7. Verifying User B cannot self-promote to Admin...");
  const { error: roleErr } = await clientB
    .from("family_members")
    .update({ role: "Admin" })
    .eq("user_id", signB.user.id);
  const { data: checkRole } = await clientB
    .from("family_members")
    .select("role")
    .eq("user_id", signB.user.id)
    .single();
  assert.equal(checkRole.role, "Member", `User B role must remain Member (err: ${roleErr?.message ?? "blocked by RLS"})`);

  console.log("ALL RLS & PORTFOLIO VERIFICATION CHECKS PASSED!");
}

run().catch((err) => {
  console.error("VERIFICATION FAILED:", err.message);
  process.exit(1);
});
