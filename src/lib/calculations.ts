import {
  format,
  parseISO,
  isValid,
  getDaysInMonth,
  subMonths,
} from "date-fns";
import Decimal from "decimal.js";
import { computeAssetPositionDecimal } from "@/lib/mf-accounting";
import type {
  Asset,
  AssetType,
  CashAdjustment,
  Expense,
  FamilyMember,
  Holding,
  IncomeEntry,
  InvestmentTransaction,
} from "@/types/finance";

// ============================================================================
// EXPENSE MODULE CALCULATIONS (Strictly independent from Wealth module)
// ============================================================================

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getExpensesForMonth(
  expenses: Expense[],
  monthKey: string
): Expense[] {
  return expenses.filter((e) => e.date.startsWith(monthKey));
}

export function getTotalExpenses(expenses: Expense[]): number {
  return expenses.reduce((sum, e) => sum + e.amount, 0);
}

export function getMonthOverMonthChange(
  expenses: Expense[],
  currentMonthKey: string
): {
  currentTotal: number;
  previousTotal: number;
  delta: number;
  deltaPct: number;
} {
  const currentTotal = getTotalExpenses(
    getExpensesForMonth(expenses, currentMonthKey)
  );
  const parsed = parseISO(`${currentMonthKey}-01`);
  const prevMonthKey = isValid(parsed)
    ? format(subMonths(parsed, 1), "yyyy-MM")
    : "";
  const previousTotal = prevMonthKey
    ? getTotalExpenses(getExpensesForMonth(expenses, prevMonthKey))
    : 0;
  const delta = currentTotal - previousTotal;
  const deltaPct = previousTotal > 0 ? (delta / previousTotal) * 100 : 0;

  return { currentTotal, previousTotal, delta, deltaPct };
}

export function getAverageDailyExpense(
  expenses: Expense[],
  monthKey: string,
  referenceDay?: number
): number {
  const monthExpenses = getExpensesForMonth(expenses, monthKey);
  const total = getTotalExpenses(monthExpenses);
  const parsed = parseISO(`${monthKey}-01`);
  const days = referenceDay ?? (isValid(parsed) ? getDaysInMonth(parsed) : 30);
  return days > 0 ? total / days : 0;
}

export function getMonthlyExpenseTrend(
  expenses: Expense[],
  endMonthKey: string,
  monthsCount = 6
): {
  monthKey: string;
  label: string;
  total: number;
  personal: number;
  shared: number;
}[] {
  const endDate = parseISO(`${endMonthKey}-01`);
  if (!isValid(endDate)) return [];

  const result: {
    monthKey: string;
    label: string;
    total: number;
    personal: number;
    shared: number;
  }[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = subMonths(endDate, i);
    const key = format(d, "yyyy-MM");
    const label = format(d, "MMM yy");
    const monthItems = getExpensesForMonth(expenses, key);
    const personal = monthItems
      .filter((e) => e.type === "Personal")
      .reduce((s, e) => s + e.amount, 0);
    const shared = monthItems
      .filter((e) => e.type === "Family / Shared")
      .reduce((s, e) => s + e.amount, 0);
    result.push({
      monthKey: key,
      label,
      total: personal + shared,
      personal,
      shared,
    });
  }

  return result;
}

export function getDailyExpenseTrend(
  expenses: Expense[],
  monthKey?: string
): { date: string; day: string; total: number }[] {
  const list = monthKey ? getExpensesForMonth(expenses, monthKey) : expenses;
  const byDate = new Map<string, number>();

  for (const exp of list) {
    byDate.set(exp.date, (byDate.get(exp.date) ?? 0) + exp.amount);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, total]) => ({
      date,
      day: format(parseISO(date), "d MMM"),
      total,
    }));
}

export function getDailyExpenseTrendForMonths(
  expenses: Expense[],
  endDateStr: string,
  monthsCount: number
): { date: string; label: string; total: number; personal: number; shared: number }[] {
  const endDate = parseISO(endDateStr);
  if (!isValid(endDate)) return [];

  const startDate = subMonths(endDate, monthsCount);
  const startKey = format(startDate, "yyyy-MM-dd");
  const endKey = format(endDate, "yyyy-MM-dd");

  const byDate = new Map<string, { personal: number; shared: number }>();
  for (const exp of expenses) {
    if (exp.date < startKey || exp.date > endKey) continue;
    const prev = byDate.get(exp.date) ?? { personal: 0, shared: 0 };
    if (exp.type === "Personal") {
      prev.personal += exp.amount;
    } else {
      prev.shared += exp.amount;
    }
    byDate.set(exp.date, prev);
  }

  return Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vals]) => ({
      date,
      label: format(parseISO(date), monthsCount >= 6 ? "d MMM yy" : "d MMM"),
      total: vals.personal + vals.shared,
      personal: vals.personal,
      shared: vals.shared,
    }));
}

export function getCategoryWiseSpending(
  expenses: Expense[],
  limit = 10
): { itemName: string; total: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>();

  for (const exp of expenses) {
    const label = exp.category?.trim() || "Uncategorized";
    const prev = map.get(label) ?? { total: 0, count: 0 };
    map.set(label, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([itemName, data]) => ({ itemName, ...data }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function getItemWiseSpending(
  expenses: Expense[],
  limit = 10
): { itemName: string; total: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>();

  for (const exp of expenses) {
    const prev = map.get(exp.itemName) ?? { total: 0, count: 0 };
    map.set(exp.itemName, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([itemName, data]) => ({ itemName, ...data }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function getMemberWiseSpending(
  expenses: Expense[],
  members: FamilyMember[]
): {
  memberId: string;
  name: string;
  shortName: string;
  total: number;
  count: number;
  personal: number;
  shared: number;
  color: string;
}[] {
  const map = new Map<
    string,
    { total: number; count: number; personal: number; shared: number }
  >();

  for (const exp of expenses) {
    const prev = map.get(exp.paidById) ?? {
      total: 0,
      count: 0,
      personal: 0,
      shared: 0,
    };
    map.set(exp.paidById, {
      total: prev.total + exp.amount,
      count: prev.count + 1,
      personal: prev.personal + (exp.type === "Personal" ? exp.amount : 0),
      shared: prev.shared + (exp.type === "Family / Shared" ? exp.amount : 0),
    });
  }

  return members
    .map((m) => {
      const data = map.get(m.id) ?? {
        total: 0,
        count: 0,
        personal: 0,
        shared: 0,
      };
      return {
        memberId: m.id,
        name: m.name,
        shortName: m.name.split(" ")[0],
        color: m.avatarColor,
        ...data,
      };
    })
    .filter((entry) => entry.count > 0 || members.length <= 5)
    .sort((a, b) => b.total - a.total);
}

export function getExpenseTypeSplit(expenses: Expense[]): {
  name: "Personal" | "Family / Shared";
  value: number;
  count: number;
  pct: number;
}[] {
  const personalItems = expenses.filter((e) => e.type === "Personal");
  const sharedItems = expenses.filter((e) => e.type === "Family / Shared");
  const personalTotal = getTotalExpenses(personalItems);
  const sharedTotal = getTotalExpenses(sharedItems);
  const grandTotal = personalTotal + sharedTotal;

  return [
    {
      name: "Family / Shared",
      value: sharedTotal,
      count: sharedItems.length,
      pct: grandTotal > 0 ? (sharedTotal / grandTotal) * 100 : 0,
    },
    {
      name: "Personal",
      value: personalTotal,
      count: personalItems.length,
      pct: grandTotal > 0 ? (personalTotal / grandTotal) * 100 : 0,
    },
  ];
}

// ============================================================================
// WEALTH & PORTFOLIO CALCULATIONS (Strictly independent from Expense module)
// ============================================================================

export function computePortfolioSummary(
  assets: Asset[],
  transactions: InvestmentTransaction[],
  income: IncomeEntry[],
  cashAdjustments: CashAdjustment[]
): {
  holdings: Holding[];
  totalInvested: number;
  investmentValue: number;
  unrealisedGain: number;
  unrealisedGainPct: number;
  realisedGain: number;
  totalIncome: number;
  totalAdjustments: number;
  totalBuys: number;
  totalSells: number;
  cashBalance: number;
  netWorth: number;
  allocation: { type: AssetType; value: number; pct: number }[];
} {
  const assetMap = new Map<string, Asset>(assets.map((a) => [a.id, a]));

  // Group transactions by assetId (unique per user; MF schemes keyed by exact scheme_code)
  const txByAsset = new Map<string, InvestmentTransaction[]>();
  for (const tx of transactions) {
    const arr = txByAsset.get(tx.assetId) ?? [];
    arr.push(tx);
    txByAsset.set(tx.assetId, arr);
  }

  const holdings: Holding[] = [];
  let totalInvestedDec = new Decimal(0);
  let investmentValueDec = new Decimal(0);
  let realisedGainDec = new Decimal(0);
  let totalBuysDec = new Decimal(0);
  let totalSellsDec = new Decimal(0);

  for (const [assetId, assetTxs] of txByAsset.entries()) {
    const asset = assetMap.get(assetId);
    if (!asset) continue;

    try {
      const pos = computeAssetPositionDecimal(
        assetTxs.map((t) => ({
          id: t.id,
          date: t.allotmentDate ?? t.date,
          createdAt: t.createdAt,
          type: t.type,
          quantity: t.quantityRaw,
          executedPrice: t.executedPriceRaw,
          grossAmount: t.grossAmountRaw,
          charges: t.chargesRaw,
          netAmount: t.netAmountRaw,
          realisedPnl: t.realisedPnl,
        })),
        asset.currentPriceRaw
      );

      totalBuysDec = totalBuysDec.plus(pos.totalBuyCashOutflow);
      totalSellsDec = totalSellsDec.plus(pos.totalSellCashInflow);
      realisedGainDec = realisedGainDec.plus(pos.totalRealisedGain);

      if (pos.remainingUnits.gt(0)) {
        totalInvestedDec = totalInvestedDec.plus(pos.remainingCostBasis);
        investmentValueDec = investmentValueDec.plus(pos.currentMarketValue);

        holdings.push({
          asset,
          quantity: pos.remainingUnits.toNumber(),
          quantityRaw: pos.remainingUnits.toDecimalPlaces(6).toString(),
          avgBuyPrice: pos.weightedAvgCost.toNumber(),
          avgBuyPriceRaw: pos.weightedAvgCost.toDecimalPlaces(4).toString(),
          investedAmount: pos.remainingCostBasis.toNumber(),
          currentValue: pos.currentMarketValue.toNumber(),
          unrealisedGain: pos.unrealisedGain.toNumber(),
          unrealisedGainPct: pos.unrealisedGainPct.toNumber(),
        });
      }
    } catch {
      // Skip inconsistent legacy rows gracefully rather than crashing dashboard
    }
  }

  holdings.sort((a, b) => b.currentValue - a.currentValue);

  const totalInvested = totalInvestedDec.toNumber();
  const investmentValue = investmentValueDec.toNumber();
  const unrealisedGainDec = investmentValueDec.minus(totalInvestedDec);
  const unrealisedGain = unrealisedGainDec.toNumber();
  const unrealisedGainPct = totalInvestedDec.gt(0)
    ? unrealisedGainDec.div(totalInvestedDec).times(100).toNumber()
    : 0;
  const realisedGain = realisedGainDec.toNumber();
  const totalBuys = totalBuysDec.toNumber();
  const totalSells = totalSellsDec.toNumber();

  const totalIncomeDec = income.reduce(
    (s, inc) => s.plus(inc.amount),
    new Decimal(0)
  );
  const totalAdjustmentsDec = cashAdjustments.reduce(
    (s, c) => s.plus(c.amount),
    new Decimal(0)
  );
  const cashBalanceDec = totalIncomeDec
    .plus(totalAdjustmentsDec)
    .plus(totalSellsDec)
    .minus(totalBuysDec);

  const totalIncome = totalIncomeDec.toNumber();
  const totalAdjustments = totalAdjustmentsDec.toNumber();
  const cashBalance = cashBalanceDec.toNumber();
  const netWorth = cashBalanceDec.plus(investmentValueDec).toNumber();

  const allocMap = new Map<AssetType, number>();
  for (const h of holdings) {
    allocMap.set(
      h.asset.type,
      (allocMap.get(h.asset.type) ?? 0) + h.currentValue
    );
  }

  const order: AssetType[] = ["NSE Stock", "BSE Stock", "ETF", "Mutual Fund"];
  const allocation = order
    .map((type) => {
      const value = allocMap.get(type) ?? 0;
      return {
        type,
        value,
        pct: investmentValue > 0 ? (value / investmentValue) * 100 : 0,
      };
    })
    .filter((item) => item.value > 0);

  return {
    holdings,
    totalInvested,
    investmentValue,
    unrealisedGain,
    unrealisedGainPct,
    realisedGain,
    totalIncome,
    totalAdjustments,
    totalBuys,
    totalSells,
    cashBalance,
    netWorth,
    allocation,
  };
}

export function getHeldQuantity(
  transactions: InvestmentTransaction[],
  assetId: string
): number {
  return transactions
    .filter((tx) => tx.assetId === assetId)
    .reduce(
      (qty, tx) => (tx.type === "Buy" ? qty + tx.quantity : qty - tx.quantity),
      0
    );
}

export function getSourceWiseIncome(
  income: IncomeEntry[]
): { source: string; total: number; count: number; pct: number }[] {
  const map = new Map<string, { total: number; count: number }>();
  const grandTotal = income.reduce((s, i) => s + i.amount, 0);

  for (const entry of income) {
    const key = entry.source.trim();
    const prev = map.get(key) ?? { total: 0, count: 0 };
    map.set(key, {
      total: prev.total + entry.amount,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([source, d]) => ({
      source,
      total: d.total,
      count: d.count,
      pct: grandTotal > 0 ? (d.total / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}
