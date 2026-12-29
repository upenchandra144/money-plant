import Decimal from "decimal.js";

// Configure high precision suitable for mutual fund NAVs, units, and INR amounts.
Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export type AccountingTxType = "Buy" | "Sell";

export interface AccountingTransaction {
  id: string;
  date: string; // YYYY-MM-DD (or allotment/redemption date)
  createdAt: string;
  type: AccountingTxType;
  quantity: string | number;
  executedPrice: string | number;
  grossAmount?: string | number | null; // total amount debited on Buy/MF Purchase
  charges?: string | number | null; // stamp duty / exit load / deductions
  netAmount?: string | number | null; // actual net proceeds on Sell/MF Redemption
  realisedPnl?: string | number | null;
}

export interface ComputedTxDetail {
  id: string;
  type: AccountingTxType;
  quantity: Decimal;
  executedPrice: Decimal;
  grossAmount: Decimal | null;
  charges: Decimal;
  netAmount: Decimal | null;
  preSaleWeightedAvgCost: Decimal | null;
  realisedPnl: Decimal | null;
}

export interface AssetPositionDecimal {
  remainingUnits: Decimal;
  remainingCostBasis: Decimal;
  weightedAvgCost: Decimal;
  currentMarketValue: Decimal;
  unrealisedGain: Decimal;
  unrealisedGainPct: Decimal;
  totalRealisedGain: Decimal;
  totalBuyCashOutflow: Decimal;
  totalSellCashInflow: Decimal;
  txDetails: ComputedTxDetail[];
}

export function toDecimal(value: string | number | Decimal | null | undefined): Decimal {
  if (value instanceof Decimal) return value;
  if (value === null || value === undefined || value === "") return new Decimal(0);
  return new Decimal(value);
}

/**
 * Preliminary unit estimate for a mutual fund purchase:
 *   (Total Amount Debited - Charges / Deductions) / Applicable Purchase NAV
 * Actual allotted units from AMC confirmation or CAS always take precedence when stored.
 */
export function estimateMfPurchaseUnits(
  totalAmountDebited: string | number | Decimal,
  applicableNav: string | number | Decimal,
  charges: string | number | Decimal = 0
): Decimal {
  const total = toDecimal(totalAmountDebited);
  const nav = toDecimal(applicableNav);
  const fee = toDecimal(charges);

  if (total.lte(0)) {
    throw new Error("Total amount debited must be greater than zero.");
  }
  if (nav.lte(0)) {
    throw new Error("Applicable NAV must be greater than zero.");
  }
  if (fee.lt(0)) {
    throw new Error("Charges cannot be negative.");
  }
  const amountApplied = total.minus(fee);
  if (amountApplied.lte(0)) {
    throw new Error("Charges cannot equal or exceed total amount debited.");
  }
  return amountApplied.div(nav);
}

/**
 * Estimated net redemption proceeds for a mutual fund redemption:
 *   (Units Redeemed × Applicable Redemption NAV) - Exit Load / Applicable Charges
 */
export function estimateMfRedemptionProceeds(
  unitsRedeemed: string | number | Decimal,
  applicableNav: string | number | Decimal,
  exitLoadCharges: string | number | Decimal = 0
): Decimal {
  const units = toDecimal(unitsRedeemed);
  const nav = toDecimal(applicableNav);
  const fee = toDecimal(exitLoadCharges);

  if (units.lte(0)) {
    throw new Error("Units to redeem must be greater than zero.");
  }
  if (nav.lte(0)) {
    throw new Error("Applicable redemption NAV must be greater than zero.");
  }
  if (fee.lt(0)) {
    throw new Error("Exit load / charges cannot be negative.");
  }
  return units.times(nav).minus(fee);
}

/**
 * Computes exact holdings, moving weighted-average cost basis, realised P&L,
 * cash flows, and current mark-to-market valuation for a single asset.
 *
 * IMPORTANT: For portfolio performance tracking only — NOT an official tax computation.
 * Historical transaction NAVs are never overwritten by latestApprovedNav.
 */
export function computeAssetPositionDecimal(
  transactions: AccountingTransaction[],
  latestApprovedNav: string | number | Decimal
): AssetPositionDecimal {
  const sorted = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.createdAt !== b.createdAt) return a.createdAt.localeCompare(b.createdAt);
    return a.id.localeCompare(b.id);
  });

  let remainingUnits = new Decimal(0);
  let remainingCostBasis = new Decimal(0);
  let weightedAvgCost = new Decimal(0);
  let totalRealisedGain = new Decimal(0);
  let totalBuyCashOutflow = new Decimal(0);
  let totalSellCashInflow = new Decimal(0);
  const txDetails: ComputedTxDetail[] = [];

  // Tiny tolerance for floating decimal dust (e.g., 0.000000001 units)
  const ZERO_EPS = new Decimal("0.0000005");

  for (const tx of sorted) {
    const qty = toDecimal(tx.quantity);
    const nav = toDecimal(tx.executedPrice);
    const charges = toDecimal(tx.charges);

    if (qty.lte(0)) {
      throw new Error(`Transaction ${tx.id}: quantity must be greater than zero.`);
    }

    if (tx.type === "Buy") {
      // Total cost basis = actual gross amount debited if provided, otherwise qty * price + charges
      const cost =
        tx.grossAmount !== null && tx.grossAmount !== undefined
          ? toDecimal(tx.grossAmount)
          : qty.times(nav).plus(charges);

      totalBuyCashOutflow = totalBuyCashOutflow.plus(cost);
      remainingUnits = remainingUnits.plus(qty);
      remainingCostBasis = remainingCostBasis.plus(cost);
      weightedAvgCost = remainingUnits.gt(0)
        ? remainingCostBasis.div(remainingUnits)
        : new Decimal(0);

      txDetails.push({
        id: tx.id,
        type: "Buy",
        quantity: qty,
        executedPrice: nav,
        grossAmount: cost,
        charges,
        netAmount: null,
        preSaleWeightedAvgCost: null,
        realisedPnl: null,
      });
    } else {
      if (qty.gt(remainingUnits.plus(ZERO_EPS))) {
        throw new Error(
          `Cannot redeem ${qty.toString()} units. Only ${remainingUnits.toDecimalPlaces(6).toString()} units held.`
        );
      }

      const effectiveQty = qty.gt(remainingUnits) ? remainingUnits : qty;
      const preSaleAvg = weightedAvgCost;
      const costOfRedeemed = effectiveQty.times(preSaleAvg);

      const netProceeds =
        tx.netAmount !== null && tx.netAmount !== undefined
          ? toDecimal(tx.netAmount)
          : effectiveQty.times(nav).minus(charges);

      const realisedPnl = netProceeds.minus(costOfRedeemed);
      totalSellCashInflow = totalSellCashInflow.plus(netProceeds);
      totalRealisedGain = totalRealisedGain.plus(realisedPnl);

      remainingUnits = remainingUnits.minus(effectiveQty);
      remainingCostBasis = remainingCostBasis.minus(costOfRedeemed);

      if (remainingUnits.lte(ZERO_EPS)) {
        remainingUnits = new Decimal(0);
        remainingCostBasis = new Decimal(0);
        weightedAvgCost = new Decimal(0);
      } else {
        weightedAvgCost = remainingCostBasis.div(remainingUnits);
      }

      txDetails.push({
        id: tx.id,
        type: "Sell",
        quantity: effectiveQty,
        executedPrice: nav,
        grossAmount: null,
        charges,
        netAmount: netProceeds,
        preSaleWeightedAvgCost: preSaleAvg,
        realisedPnl,
      });
    }
  }

  const navDecimal = toDecimal(latestApprovedNav);
  const currentMarketValue = remainingUnits.times(navDecimal);
  const unrealisedGain = currentMarketValue.minus(remainingCostBasis);
  const unrealisedGainPct = remainingCostBasis.gt(0)
    ? unrealisedGain.div(remainingCostBasis).times(100)
    : new Decimal(0);

  return {
    remainingUnits,
    remainingCostBasis,
    weightedAvgCost,
    currentMarketValue,
    unrealisedGain,
    unrealisedGainPct,
    totalRealisedGain,
    totalBuyCashOutflow,
    totalSellCashInflow,
    txDetails,
  };
}
