import test from "node:test";
import assert from "node:assert/strict";
import {
  computeAssetPositionDecimal,
  estimateMfPurchaseUnits,
  estimateMfRedemptionProceeds,
} from "../src/lib/mf-accounting.ts";

test("multiple purchases at different NAVs (spec example: ₹5,000 @ 50 + ₹5,000 @ 40)", () => {
  const units1 = estimateMfPurchaseUnits("5000", "50");
  const units2 = estimateMfPurchaseUnits("5000", "40");
  assert.equal(units1.toString(), "100");
  assert.equal(units2.toString(), "125");

  const pos = computeAssetPositionDecimal(
    [
      {
        id: "tx-1",
        date: "2026-01-10",
        createdAt: "2026-01-10T10:00:00Z",
        type: "Buy",
        quantity: units1.toString(),
        executedPrice: "50",
        grossAmount: "5000",
        charges: "0",
      },
      {
        id: "tx-2",
        date: "2026-02-10",
        createdAt: "2026-02-10T10:00:00Z",
        type: "Buy",
        quantity: units2.toString(),
        executedPrice: "40",
        grossAmount: "5000",
        charges: "0",
      },
    ],
    "60"
  );

  assert.equal(pos.remainingUnits.toString(), "225");
  assert.equal(pos.remainingCostBasis.toString(), "10000");
  assert.equal(pos.weightedAvgCost.toDecimalPlaces(4).toString(), "44.4444");
  // Current value = 225 * 60 = 13,500; Unrealised = 3,500
  assert.equal(pos.currentMarketValue.toString(), "13500");
  assert.equal(pos.unrealisedGain.toString(), "3500");
});

test("actual allotted units from AMC/CAS override estimate and handle stamp duty charges", () => {
  // Stamp duty = 0.005% of ₹10,000 = ₹0.50 -> ₹9,999.50 applied at NAV ₹82.3456
  const est = estimateMfPurchaseUnits("10000", "82.3456", "0.50");
  assert.equal(est.toDecimalPlaces(4).toString(), "121.4333");

  // AMC CAS confirms exact allotted units: 121.433
  const pos = computeAssetPositionDecimal(
    [
      {
        id: "tx-cas",
        date: "2026-03-01",
        createdAt: "2026-03-01T10:00:00Z",
        type: "Buy",
        quantity: "121.433",
        executedPrice: "82.3456",
        grossAmount: "10000",
        charges: "0.50",
      },
    ],
    "90"
  );

  assert.equal(pos.remainingUnits.toString(), "121.433");
  assert.equal(pos.remainingCostBasis.toString(), "10000");
  assert.equal(pos.totalBuyCashOutflow.toString(), "10000");
  assert.equal(pos.currentMarketValue.toDecimalPlaces(2).toString(), "10928.97");
});

test("partial redemption reduces exact units, deducts exit load, and preserves remaining cost basis", () => {
  // Buy 100 @ 50 (₹5,000) + 125 @ 40 (₹5,000) => 225 units, cost basis ₹10,000, avg = 44.444444...
  // Redeem 90 units @ NAV ₹60, exit load ₹54 => net proceeds = 5400 - 54 = 5346
  // Cost of 90 units = 90 * (10000/225) = 4000 exact!
  // Realised gain = 5346 - 4000 = 1346 exact!
  const estProceeds = estimateMfRedemptionProceeds("90", "60", "54");
  assert.equal(estProceeds.toString(), "5346");

  const pos = computeAssetPositionDecimal(
    [
      {
        id: "tx-1",
        date: "2026-01-10",
        createdAt: "2026-01-10T10:00:00Z",
        type: "Buy",
        quantity: "100",
        executedPrice: "50",
        grossAmount: "5000",
      },
      {
        id: "tx-2",
        date: "2026-02-10",
        createdAt: "2026-02-10T10:00:00Z",
        type: "Buy",
        quantity: "125",
        executedPrice: "40",
        grossAmount: "5000",
      },
      {
        id: "tx-3",
        date: "2026-04-10",
        createdAt: "2026-04-10T10:00:00Z",
        type: "Sell",
        quantity: "90",
        executedPrice: "60",
        charges: "54",
        netAmount: "5346",
      },
    ],
    "65"
  );

  assert.equal(pos.remainingUnits.toString(), "135");
  assert.equal(pos.remainingCostBasis.toDecimalPlaces(2).toString(), "6000");
  assert.equal(pos.weightedAvgCost.toDecimalPlaces(4).toString(), "44.4444");
  assert.equal(pos.totalRealisedGain.toDecimalPlaces(2).toString(), "1346");
  // Valuation updated to NAV 65: 135 * 65 = 8775, unrealised = 8775 - 6000 = 2775
  assert.equal(pos.currentMarketValue.toDecimalPlaces(2).toString(), "8775");
  assert.equal(pos.unrealisedGain.toDecimalPlaces(2).toString(), "2775");
  // Historical NAVs remain untouched
  assert.equal(pos.txDetails[0].executedPrice.toString(), "50");
  assert.equal(pos.txDetails[1].executedPrice.toString(), "40");
  assert.equal(pos.txDetails[2].executedPrice.toString(), "60");
});

test("full redemption zeroes remaining units and cost basis cleanly", () => {
  const pos = computeAssetPositionDecimal(
    [
      {
        id: "tx-1",
        date: "2026-01-10",
        createdAt: "2026-01-10T10:00:00Z",
        type: "Buy",
        quantity: "100.1234",
        executedPrice: "50",
        grossAmount: "5006.17",
      },
      {
        id: "tx-2",
        date: "2026-05-10",
        createdAt: "2026-05-10T10:00:00Z",
        type: "Sell",
        quantity: "100.1234",
        executedPrice: "60",
        netAmount: "6007.404",
      },
    ],
    "99"
  );

  assert.equal(pos.remainingUnits.toString(), "0");
  assert.equal(pos.remainingCostBasis.toString(), "0");
  assert.equal(pos.currentMarketValue.toString(), "0");
  assert.equal(pos.unrealisedGain.toString(), "0");
  assert.equal(pos.totalRealisedGain.toDecimalPlaces(3).toString(), "1001.234");
});

test("rejects redeeming more units than currently held", () => {
  assert.throws(() => {
    computeAssetPositionDecimal(
      [
        {
          id: "tx-1",
          date: "2026-01-10",
          createdAt: "2026-01-10T10:00:00Z",
          type: "Buy",
          quantity: "50",
          executedPrice: "40",
          grossAmount: "2000",
        },
        {
          id: "tx-2",
          date: "2026-02-10",
          createdAt: "2026-02-10T10:00:00Z",
          type: "Sell",
          quantity: "51",
          executedPrice: "45",
        },
      ],
      "45"
    );
  }, /Cannot redeem/);
});

test("updating latest approved NAV affects only current valuation, never historical realised P&L", () => {
  const txs = [
    {
      id: "tx-1",
      date: "2026-01-01",
      createdAt: "2026-01-01T10:00:00Z",
      type: "Buy" as const,
      quantity: "100",
      executedPrice: "50",
      grossAmount: "5000",
    },
    {
      id: "tx-2",
      date: "2026-03-01",
      createdAt: "2026-03-01T10:00:00Z",
      type: "Sell" as const,
      quantity: "40",
      executedPrice: "60",
      netAmount: "2400",
    },
  ];

  const atNav70 = computeAssetPositionDecimal(txs, "70");
  const atNav80 = computeAssetPositionDecimal(txs, "80");

  assert.equal(atNav70.totalRealisedGain.toString(), "400");
  assert.equal(atNav80.totalRealisedGain.toString(), "400");
  assert.equal(atNav70.currentMarketValue.toString(), "4200");
  assert.equal(atNav80.currentMarketValue.toString(), "4800");
  assert.equal(atNav80.unrealisedGain.toString(), "1800");
});

test("post-confirmation correction updates realised gain accurately", () => {
  // Original purchase estimate: 100 units @ ₹50 for ₹5,000, redeemed 50 @ ₹60 => gain 500
  // CAS confirms only 98 units allotted for ₹5,000 (avg cost = 51.020408...)
  const afterConfirm = computeAssetPositionDecimal(
    [
      {
        id: "tx-1",
        date: "2026-01-01",
        createdAt: "2026-01-01T10:00:00Z",
        type: "Buy",
        quantity: "98",
        executedPrice: "51.0204",
        grossAmount: "5000",
      },
      {
        id: "tx-2",
        date: "2026-03-01",
        createdAt: "2026-03-01T10:00:00Z",
        type: "Sell",
        quantity: "50",
        executedPrice: "60",
        netAmount: "3000",
      },
    ],
    "60"
  );

  // Cost of 50 units = 50 * (5000/98) = 2551.0204...; realised = 3000 - 2551.0204 = 448.98
  assert.equal(afterConfirm.totalRealisedGain.toDecimalPlaces(2).toString(), "448.98");
  assert.equal(afterConfirm.remainingUnits.toString(), "48");
});
