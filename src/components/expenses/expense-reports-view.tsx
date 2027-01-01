"use client";

import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { FeaturedMetricCard } from "@/components/shared/featured-metric-card";
import { SpendingTrendCard } from "@/components/charts/spending-trend-card";
import { ItemSpendingChart } from "@/components/charts/item-spending-chart";
import { MemberSpendingChart } from "@/components/charts/member-spending-chart";
import { ExpenseSplitChart } from "@/components/charts/expense-split-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppState } from "@/context/app-state-context";
import {
  getAverageDailyExpense,
  getCategoryWiseSpending,
  getExpensesForMonth,
  getExpenseTypeSplit,
  getItemWiseSpending,
  getMemberWiseSpending,
  getMonthOverMonthChange,
  getTotalExpenses,
} from "@/lib/calculations";
import { exportExpensesToCSV, exportExpensesToExcel } from "@/lib/export";
import { formatMonthLabel, formatPercent } from "@/lib/format";

export function ExpenseReportsView() {
  const {
    loading,
    todayIST,
    expenses,
    members,
    itemSuggestions,
    categorySuggestions,
    preferences,
    formatMoney: formatINR,
  } = useAppState();
  const compact = preferences.compactNumbers;
  const currentMonth = todayIST.slice(0, 7);
  const currentYear = todayIST.slice(0, 4);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [memberFilter, setMemberFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [itemFilter, setItemFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const monthOptions = useMemo(() => {
    const keys = new Set([currentMonth, ...expenses.map((e) => e.date.slice(0, 7))]);
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [expenses, currentMonth]);

  const yearOptions = useMemo(() => {
    const yrs = new Set([currentYear, ...expenses.map((e) => e.date.slice(0, 4))]);
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [expenses, currentYear]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>(categorySuggestions);
    for (const e of expenses) {
      if (e.category?.trim()) set.add(e.category.trim());
    }
    return Array.from(set);
  }, [categorySuggestions, expenses]);

  const scopedExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (memberFilter !== "all" && e.paidById !== memberFilter) return false;
      if (typeFilter !== "all" && e.type !== typeFilter) return false;
      if (categoryFilter === "__none__" && e.category?.trim()) return false;
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "__none__" &&
        (e.category ?? "").toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (itemFilter !== "all" && e.itemName !== itemFilter) return false;
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
      return true;
    });
  }, [
    expenses,
    memberFilter,
    typeFilter,
    categoryFilter,
    itemFilter,
    fromDate,
    toDate,
  ]);

  const isCustomRange = Boolean(fromDate || toDate);

  const periodExpenses = useMemo(
    () =>
      isCustomRange
        ? scopedExpenses
        : getExpensesForMonth(scopedExpenses, selectedMonth),
    [scopedExpenses, selectedMonth, isCustomRange]
  );

  const annualExpenses = useMemo(
    () => scopedExpenses.filter((e) => e.date.startsWith(selectedYear)),
    [scopedExpenses, selectedYear]
  );

  const periodTotal = getTotalExpenses(periodExpenses);
  const annualTotal = getTotalExpenses(annualExpenses);
  const mom = getMonthOverMonthChange(scopedExpenses, selectedMonth);
  const todayDay =
    selectedMonth === currentMonth ? Number(todayIST.slice(8, 10)) : undefined;
  const avgDaily = getAverageDailyExpense(
    scopedExpenses,
    selectedMonth,
    todayDay
  );

  const itemSpending = getItemWiseSpending(periodExpenses, 8);
  const categorySpending = getCategoryWiseSpending(periodExpenses, 8);
  const memberSpending = getMemberWiseSpending(periodExpenses, members);
  const split = getExpenseTypeSplit(periodExpenses);

  const periodLabel = isCustomRange
    ? `${fromDate || "Start"} to ${toDate || "Today"}`
    : formatMonthLabel(selectedMonth);

  const handleCSVExport = () => {
    if (periodExpenses.length === 0) {
      toast.info("No expenses match the selected filters.");
      return;
    }
    exportExpensesToCSV(
      periodExpenses,
      members,
      `money-plant-expenses-${isCustomRange ? "custom" : selectedMonth}.csv`
    );
    toast.success(`Exported ${periodExpenses.length} entries to CSV`);
  };

  const handleExcelExport = () => {
    if (periodExpenses.length === 0) {
      toast.info("No expenses match the selected filters.");
      return;
    }
    exportExpensesToExcel(
      periodExpenses,
      members,
      `money-plant-expenses-${isCustomRange ? "custom" : selectedMonth}.xlsx`,
      {
        periodLabel,
        total: periodTotal,
        sharedTotal: split[0].value,
        personalTotal: split[1].value,
        count: periodExpenses.length,
      }
    );
    toast.success(`Exported ${periodExpenses.length} entries to Excel (.xlsx)`);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Expense Analytics"
        title="Expense Reports"
        description="Complete database-backed aggregations across items, members, and Personal vs Family / Shared classifications."
        actions={
          <>
            <Button variant="outline" onClick={handleCSVExport}>
              <Download className="size-4" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={handleExcelExport}>
              <FileSpreadsheet className="size-4" />
              Export Excel
            </Button>
          </>
        }
      />

      {/* Filter Row */}
      <div className="rounded-lg border border-[#E7E5DF] bg-white p-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          <div className="space-y-1">
            <label
              htmlFor="report-month"
              className="text-[11px] font-medium text-[#737A74]"
            >
              Month
            </label>
            <Select
              value={selectedMonth}
              onValueChange={(v) => v && setSelectedMonth(v)}
            >
              <SelectTrigger
                id="report-month"
                className="h-9 w-full bg-[#FAF9F6]"
              >
                <SelectValue>{formatMonthLabel(selectedMonth)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {monthOptions.map((mk) => (
                  <SelectItem key={mk} value={mk}>
                    {formatMonthLabel(mk)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-year"
              className="text-[11px] font-medium text-[#737A74]"
            >
              Year
            </label>
            <Select
              value={selectedYear}
              onValueChange={(v) => v && setSelectedYear(v)}
            >
              <SelectTrigger
                id="report-year"
                className="h-9 w-full bg-[#FAF9F6]"
              >
                <SelectValue>{selectedYear}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {yearOptions.map((yr) => (
                  <SelectItem key={yr} value={yr}>
                    {yr}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-member"
              className="text-[11px] font-medium text-[#737A74]"
            >
              Member
            </label>
            <Select
              value={memberFilter}
              onValueChange={(v) => v && setMemberFilter(v)}
            >
              <SelectTrigger
                id="report-member"
                className="h-9 w-full bg-[#FAF9F6]"
              >
                <SelectValue>
                  {memberFilter === "all"
                    ? "All members"
                    : members.find((m) => m.id === memberFilter)?.name ??
                      "All members"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All members</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-type"
              className="text-[11px] font-medium text-[#737A74]"
            >
              Type
            </label>
            <Select
              value={typeFilter}
              onValueChange={(v) => v && setTypeFilter(v)}
            >
              <SelectTrigger
                id="report-type"
                className="h-9 w-full bg-[#FAF9F6]"
              >
                <SelectValue>
                  {typeFilter === "all" ? "All types" : typeFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="Family / Shared">Family / Shared</SelectItem>
                <SelectItem value="Personal">Personal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-category"
              className="text-[11px] font-medium text-[#737A74]"
            >
              Category
            </label>
            <Select
              value={categoryFilter}
              onValueChange={(v) => v && setCategoryFilter(v)}
            >
              <SelectTrigger
                id="report-category"
                className="h-9 w-full bg-[#FAF9F6]"
              >
                <SelectValue>
                  {categoryFilter === "all"
                    ? "All categories"
                    : categoryFilter === "__none__"
                      ? "Uncategorized"
                      : categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                <SelectItem value="__none__">Uncategorized</SelectItem>
                {categoryOptions.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-item"
              className="text-[11px] font-medium text-[#737A74]"
            >
              Item
            </label>
            <Select
              value={itemFilter}
              onValueChange={(v) => v && setItemFilter(v)}
            >
              <SelectTrigger
                id="report-item"
                className="h-9 w-full bg-[#FAF9F6]"
              >
                <SelectValue>
                  {itemFilter === "all" ? "All items" : itemFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All items</SelectItem>
                {itemSuggestions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-from"
              className="text-[11px] font-medium text-[#737A74]"
            >
              From date
            </label>
            <Input
              id="report-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 bg-[#FAF9F6]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="report-to"
              className="text-[11px] font-medium text-[#737A74]"
            >
              To date
            </label>
            <Input
              id="report-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 bg-[#FAF9F6]"
            />
          </div>
        </div>
      </div>

      {/* Featured Period Total + Supporting Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <FeaturedMetricCard
          eyebrow={isCustomRange ? "Custom Range" : "Reporting Period"}
          label={periodLabel}
          value={formatINR(periodTotal, { compact })}
          trend={
            !isCustomRange && mom.previousTotal > 0
              ? {
                  label: formatPercent(mom.deltaPct),
                  tone: mom.delta <= 0 ? "positive" : "negative",
                }
              : undefined
          }
          hint={`${periodExpenses.length} ${
            periodExpenses.length === 1 ? "transaction" : "transactions"
          }`}
          icon={<ReceiptText className="size-4" />}
          className="lg:col-span-5"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
          <StatCard
            label={`Annual (${selectedYear})`}
            value={formatINR(annualTotal, { compact })}
            hint={`${annualExpenses.length} txns YTD`}
          />
          <StatCard
            label="Month-over-month"
            value={formatINR(mom.delta, { compact, showSign: true })}
            trend={
              mom.previousTotal > 0
                ? {
                    label: formatPercent(mom.deltaPct),
                    tone: mom.delta <= 0 ? "positive" : "negative",
                  }
                : undefined
            }
            hint={`Prev: ${formatINR(mom.previousTotal, { compact })}`}
          />
          <StatCard
            label="Average daily"
            value={formatINR(avgDaily)}
            hint={formatMonthLabel(selectedMonth)}
          />
        </div>
      </div>

      {/* Interactive Monthly / Daily Spending Trend Chart */}
      <SpendingTrendCard
        expenses={scopedExpenses}
        referenceDate={
          selectedMonth === currentMonth ? todayIST : `${selectedMonth}-28`
        }
        height={260}
        showSplit
      />

      {/* Category-wise spending */}
      {categorySpending.length > 0 && (
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Category-wise spending
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Breakdown by optional expense category for {periodLabel}
            </p>
          </div>
          <ItemSpendingChart data={categorySpending} height={240} />
        </div>
      )}

      {/* Item-wise bar chart + Top spending items table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Item-wise spending
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Highest-spend items in the selected view
            </p>
          </div>
          {itemSpending.length > 0 ? (
            <ItemSpendingChart data={itemSpending} height={280} />
          ) : (
            <div className="flex h-[280px] items-center justify-center text-[13px] text-[#737A74]">
              No item data for this filter.
            </div>
          )}
        </div>

        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Top spending items
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Share of total period spend
            </p>
          </div>
          {itemSpending.length === 0 ? (
            <p className="py-12 text-center text-[13px] text-[#737A74]">
              No items in this period.
            </p>
          ) : (
            <div className="divide-y divide-[#F0EEE8]">
              {itemSpending.slice(0, 6).map((item, i) => {
                const pct =
                  periodTotal > 0 ? (item.total / periodTotal) * 100 : 0;
                return (
                  <div
                    key={item.itemName}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="tabular-nums flex size-5 shrink-0 items-center justify-center rounded-full bg-[#F3F2EE] text-[11px] font-medium text-[#4B524C]">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#181A18]">
                          {item.itemName}
                        </p>
                        <p className="text-[11px] text-[#737A74]">
                          {item.count} {item.count === 1 ? "entry" : "entries"} ·{" "}
                          {pct.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <span className="tabular-nums shrink-0 text-[13px] font-semibold text-[#181A18]">
                      {formatINR(item.total)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Member comparison & Personal vs Shared split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Member comparison
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Stacked Family / Shared and Personal expenses per member
            </p>
          </div>
          <MemberSpendingChart data={memberSpending} height={240} />
        </div>

        <div className="rounded-lg border border-[#E7E5DF] bg-white p-4 sm:p-5 lg:col-span-6">
          <div className="mb-3">
            <h2 className="text-[14.5px] font-semibold text-[#181A18]">
              Personal vs Family / Shared distribution
            </h2>
            <p className="text-[12px] text-[#737A74]">
              Classification breakdown for {periodLabel}
            </p>
          </div>
          <ExpenseSplitChart data={split} height={200} />
        </div>
      </div>
    </div>
  );
}
