"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ExpenseTrendChart } from "@/components/charts/expense-trend-chart";
import {
  getDailyExpenseTrendForMonths,
  getMonthlyExpenseTrend,
} from "@/lib/calculations";
import { cn } from "@/lib/utils";
import type { Expense } from "@/types/finance";

type Granularity = "monthly" | "daily";
type RangeMonths = 1 | 3 | 6 | 12;

interface SpendingTrendCardProps {
  expenses: Expense[];
  referenceDate: string; // YYYY-MM-DD
  height?: number;
  showSplit?: boolean;
  showReportLink?: boolean;
  className?: string;
}

const MONTHLY_RANGES: { label: string; months: RangeMonths }[] = [
  { label: "3M", months: 3 },
  { label: "6M", months: 6 },
  { label: "12M", months: 12 },
];

const DAILY_RANGES: { label: string; months: RangeMonths }[] = [
  { label: "1M", months: 1 },
  { label: "3M", months: 3 },
  { label: "6M", months: 6 },
  { label: "12M", months: 12 },
];

export function SpendingTrendCard({
  expenses,
  referenceDate,
  height = 240,
  showSplit = false,
  showReportLink = false,
  className,
}: SpendingTrendCardProps) {
  const [granularity, setGranularity] = useState<Granularity>("monthly");
  const [rangeMonths, setRangeMonths] = useState<RangeMonths>(6);

  const referenceMonth = referenceDate.slice(0, 7);

  const handleGranularityChange = (next: Granularity) => {
    setGranularity(next);
    if (next === "monthly" && rangeMonths === 1) {
      setRangeMonths(3);
    } else if (next === "daily" && rangeMonths === 6) {
      setRangeMonths(1);
    }
  };

  const chartData = useMemo(() => {
    if (granularity === "monthly") {
      const m = rangeMonths === 1 ? 3 : rangeMonths;
      return getMonthlyExpenseTrend(expenses, referenceMonth, m);
    }
    return getDailyExpenseTrendForMonths(expenses, referenceDate, rangeMonths);
  }, [expenses, granularity, rangeMonths, referenceDate, referenceMonth]);

  const activeRanges = granularity === "monthly" ? MONTHLY_RANGES : DAILY_RANGES;

  const rangeSubtitle =
    granularity === "monthly"
      ? `Last ${rangeMonths === 1 ? 3 : rangeMonths} months of recorded household spend`
      : `Daily spend across the last ${rangeMonths === 1 ? "30 days" : `${rangeMonths} months`}`;

  return (
    <div
      className={cn(
        "rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5",
        className
      )}
    >
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-[14.5px] font-semibold text-[#181A18]">
              {granularity === "monthly"
                ? "Monthly spending trend"
                : "Daily spending trend"}
            </h3>
            {showReportLink && (
              <Link
                href="/expenses/reports"
                className="text-[12px] font-medium text-[#2D6A4F] hover:underline"
              >
                Full report
              </Link>
            )}
          </div>
          <p className="text-[12px] text-[#737A74]">{rangeSubtitle}</p>
        </div>

        {/* Interactive controls: Monthly/Daily segmented switch + timeframe buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chart granularity"
            className="inline-flex rounded-lg border border-[#E7E5DF] bg-[#F3F2EE] p-0.5"
          >
            {(
              [
                { value: "monthly", label: "Monthly" },
                { value: "daily", label: "Daily" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleGranularityChange(opt.value)}
                aria-pressed={granularity === opt.value}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                  granularity === opt.value
                    ? "bg-[#1B4332] text-white shadow-xs"
                    : "text-[#4B524C] hover:text-[#181A18]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Chart timeframe"
            className="inline-flex rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] p-0.5"
          >
            {activeRanges.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => setRangeMonths(r.months)}
                aria-pressed={rangeMonths === r.months}
                className={cn(
                  "rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors",
                  rangeMonths === r.months
                    ? "bg-white text-[#1B4332] shadow-xs"
                    : "text-[#737A74] hover:text-[#181A18]"
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div
          style={{ height }}
          className="flex items-center justify-center rounded-lg border border-dashed border-[#DCD9D0] bg-[#FAF9F6] text-[13px] text-[#737A74]"
        >
          No recorded expenses in this timeframe.
        </div>
      ) : (
        <ExpenseTrendChart
          data={chartData}
          height={height}
          showSplit={showSplit}
        />
      )}
    </div>
  );
}
